import { Clock, DateClock } from '@market-miam/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DiscoveryModule } from '@nestjs/core';
import request from 'supertest';
import { EMPTY } from 'rxjs';
import { Events, FailedEvents, InMemoryFailedEvents, Lineage, Outages } from '@market-miam/event-sourcing';
import { Cadence } from './cadence';
import { HealthController } from './event-sourcing/health.controller';
import { PollSchedule } from './event-sourcing/poll-schedule';
import { Subscriptions } from './event-sourcing/subscriptions';
import { LeftUndone, Sweep } from './sweep';
import { Sweeps } from './sweeps';

const MINUTE_MS = 60 * 1000;
const EVERY_MINUTE = Cadence.every(MINUTE_MS);

const noEvents: Events = { head: () => Promise.resolve(0), loadFrom: () => Promise.resolve([]) };

describe('Sweep health', () => {
  let app: INestApplication;
  let pass: () => Promise<LeftUndone[]>;

  beforeEach(async () => {
    vi.useFakeTimers();
    pass = async () => [];
    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      controllers: [HealthController],
      providers: [
        Subscriptions,
        Lineage,
        Sweeps,
        {
          provide: 'ExpiresOrders',
          useFactory: (sweeps: Sweeps) => sweeps.register(new Sweep('ExpiresOrders', EVERY_MINUTE, EVERY_MINUTE.ticks(), () => pass())),
          inject: [Sweeps],
        },
        { provide: Events, useValue: noEvents },
        { provide: PollSchedule, useValue: PollSchedule.pokedWithBackstop(EMPTY) },
        { provide: FailedEvents, useValue: new InMemoryFailedEvents() },
        { provide: Outages, useValue: Outages.of() },
        { provide: Clock, useValue: new DateClock() },
        { provide: Logger, useValue: { log: () => undefined, error: () => undefined } },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    vi.useRealTimers();
  });

  it('lists each sweep by name with its counts while all is well', async () => {
    await vi.advanceTimersByTimeAsync(0);

    const response = await request(app.getHttpServer()).get('/health').expect(200);

    expect(response.body.sweeps).toEqual([
      { name: 'ExpiresOrders', state: 'well', failedPassesInARow: 0, leftUndone: 0, secondsSinceLastPass: 0 },
    ]);
  });

  it('goes unavailable, naming the sweep and its counts, while a sweep is failing', async () => {
    pass = async () => [{ subject: 'order-a', failure: new Error('unreadable book') }];

    await vi.advanceTimersByTimeAsync(4 * MINUTE_MS);

    const response = await request(app.getHttpServer()).get('/health').expect(503);
    expect(response.body.status).toBe('sweep-failing');
    expect(response.body.sweeps).toEqual([
      { name: 'ExpiresOrders', state: 'failing', failedPassesInARow: 5, leftUndone: 1, secondsSinceLastPass: 0 },
    ]);
  });

  it('goes unavailable while a sweep is silent', async () => {
    pass = () => new Promise<never>(() => undefined);

    await vi.advanceTimersByTimeAsync(17 * MINUTE_MS);

    const response = await request(app.getHttpServer()).get('/health').expect(503);
    expect(response.body.status).toBe('sweep-failing');
    expect(response.body.sweeps).toEqual([expect.objectContaining({ name: 'ExpiresOrders', state: 'silent' })]);
  });
});
