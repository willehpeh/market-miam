import { WorkInFlight } from '../shutdown/work-in-flight';
import { Clock, DateClock } from '@market-miam/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DiscoveryModule } from '@nestjs/core';
import request from 'supertest';
import { asyncScheduler, EMPTY } from 'rxjs';
import { CheckpointedProcessor, Checkpoints, EventPage, Events, InMemoryCheckpoints, FailedEvents, InMemoryFailedEvents, CurrentLineage, Outages, Processor, StoredEvent, CommandGateway } from '@market-miam/event-sourcing';
import { Cadence } from '../sweeps/cadence';
import { HealthController } from './health.controller';
import { PollSchedule } from '../event-sourcing/poll-schedule';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { SweepFailure } from '../sweeps/sweep';
import { SWEEP_SCHEDULER } from '../sweeps/sweep-scheduler';
import { Sweeps } from '../sweeps/sweeps';
import { StubCommandGateway } from '../testing/stub-command-gateway';

const MINUTE_MS = 60 * 1000;
const EVERY_MINUTE = Cadence.everyMinute();

const shipEvent: StoredEvent = { id: 'e1', type: 'Ship', payload: {}, version: 1, streamId: 'stream', streamPosition: 1, globalPosition: 1, timestamp: 0 };

const oneShipEvent: Events = {
  head: () => Promise.resolve(1),
  at: () => Promise.resolve(shipEvent),
  page: (_eventTypes, after) => Promise.resolve(after < 1 ? new EventPage([shipEvent], 1) : new EventPage([], after)),
};

class StripeUnreachableError extends Error {}

@CheckpointedProcessor('shipper')
class Shipper implements Processor {
  stripeIsDown = false;

  eventTypes(): string[] {
    return ['Ship'];
  }

  process(): Promise<never[]> {
    return this.stripeIsDown ? Promise.reject(new StripeUnreachableError()) : Promise.resolve([]);
  }
}

const SHUTDOWN_LIMIT_MS = 25_000;

describe('Sweep health', () => {
  let app: INestApplication;
  let pass: () => Promise<SweepFailure[]>;
  let failedEvents: InMemoryFailedEvents;

  beforeEach(async () => {
    vi.useFakeTimers();
    pass = async () => [];
    failedEvents = new InMemoryFailedEvents();
    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      controllers: [HealthController],
      providers: [
        Subscriptions,
        WorkInFlight,
        CurrentLineage,
        Sweeps,
        { provide: SWEEP_SCHEDULER, useValue: asyncScheduler },
        Shipper,
        {
          provide: 'ExpiresOrders',
          useFactory: (sweeps: Sweeps) => sweeps.register('ExpiresOrders', EVERY_MINUTE, () => pass()),
          inject: [Sweeps],
        },
        { provide: Events, useValue: oneShipEvent },
        { provide: Checkpoints, useValue: new InMemoryCheckpoints(oneShipEvent) },
        { provide: PollSchedule, useValue: PollSchedule.pokedWithBackstop(EMPTY) },
        { provide: FailedEvents, useValue: failedEvents },
        { provide: Outages, useValue: Outages.of(StripeUnreachableError) },
        { provide: CommandGateway, useValue: new StubCommandGateway() },
        { provide: Clock, useValue: new DateClock() },
        { provide: Logger, useValue: { log: () => undefined, error: () => undefined } },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    const closed = app.close();
    await vi.advanceTimersByTimeAsync(SHUTDOWN_LIMIT_MS);
    await closed;
    vi.useRealTimers();
  });

  it('lists each sweep by name with its counts while all is well', async () => {
    await vi.advanceTimersByTimeAsync(0);

    const response = await request(app.getHttpServer()).get('/health').expect(200);

    expect(response.body.sweeps).toEqual([
      { name: 'ExpiresOrders', state: 'well', wholePassesFailedInARow: 0, subjectsFailing: 0, mostTriesFailedInARow: 0, secondsSinceLastPass: 0 },
    ]);
  });

  it('goes unavailable, naming the sweep and its counts, while a sweep is failing', async () => {
    pass = async () => [{ subject: 'order-a', cause: new Error('unreadable book') }];

    await vi.advanceTimersByTimeAsync(4 * MINUTE_MS);

    const response = await request(app.getHttpServer()).get('/health').expect(503);
    expect(response.body.status).toBe('sweep-failing');
    expect(response.body.sweeps).toEqual([
      { name: 'ExpiresOrders', state: 'failing', wholePassesFailedInARow: 0, subjectsFailing: 1, mostTriesFailedInARow: 5, secondsSinceLastPass: 0 },
    ]);
  });

  it('goes unavailable while a sweep is silent', async () => {
    pass = () => new Promise<never>(() => undefined);

    await vi.advanceTimersByTimeAsync(17 * MINUTE_MS);

    const response = await request(app.getHttpServer()).get('/health').expect(503);
    expect(response.body.status).toBe('sweep-failing');
    expect(response.body.sweeps).toEqual([expect.objectContaining({ name: 'ExpiresOrders', state: 'silent' })]);
  });

  it('counts whole passes that failed apart from the orders failing, which it keeps from the last pass that finished', async () => {
    const failingOnAnOrderThenWhole = [
      async () => [{ subject: 'order-a', cause: new Error('unreadable book') }],
      () => Promise.reject(new Error('database unreachable')),
      () => Promise.reject(new Error('database unreachable')),
    ];
    pass = () => (failingOnAnOrderThenWhole.shift() ?? (async () => []))();

    await vi.advanceTimersByTimeAsync(2 * MINUTE_MS);

    const response = await request(app.getHttpServer()).get('/health').expect(200);
    expect(response.body.sweeps).toEqual([
      { name: 'ExpiresOrders', state: 'well', wholePassesFailedInARow: 2, subjectsFailing: 1, mostTriesFailedInARow: 1, secondsSinceLastPass: 0 },
    ]);
  });

  describe('with a sweep failing', () => {
    beforeEach(() => {
      pass = async () => [{ subject: 'order-a', cause: new Error('unreadable book') }];
    });

    it('answers a stuck subscription first, the wider trouble', async () => {
      app.get(Shipper).stripeIsDown = true;

      await vi.advanceTimersByTimeAsync(5 * MINUTE_MS);

      const response = await request(app.getHttpServer()).get('/health').expect(503);
      expect(response.body.status).toBe('stuck');
      expect(response.body.sweeps).toEqual([expect.objectContaining({ name: 'ExpiresOrders', state: 'failing' })]);
    });

    it('answers an event set aside first, which an operator can act on', async () => {
      await failedEvents.add({ processor: 'shipper', position: 1, tries: 7, setAsideAt: '2026-12-27T10:00:00.000Z', error: { type: 'Error' } });

      await vi.advanceTimersByTimeAsync(4 * MINUTE_MS);

      const response = await request(app.getHttpServer()).get('/health').expect(503);
      expect(response.body.status).toBe('events-set-aside');
      expect(response.body.sweeps).toEqual([expect.objectContaining({ name: 'ExpiresOrders', state: 'failing' })]);
    });
  });
});
