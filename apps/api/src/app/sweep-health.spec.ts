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

const MINUTE_MS = 60 * 1000;
const EVERY_MINUTE = Cadence.every(MINUTE_MS);

const noEvents: Events = { head: () => Promise.resolve(0), loadFrom: () => Promise.resolve([]) };

class Sweeps {
  register(sweep: Sweep): Sweep {
    return sweep;
  }
}

describe('Sweep health', () => {
  let app: INestApplication;
  let leftUndone: LeftUndone[];

  beforeEach(async () => {
    vi.useFakeTimers();
    leftUndone = [];
    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      controllers: [HealthController],
      providers: [
        Subscriptions,
        Lineage,
        Sweeps,
        {
          provide: 'ExpiresOrders',
          useFactory: (sweeps: Sweeps) => sweeps.register(new Sweep('ExpiresOrders', EVERY_MINUTE, EVERY_MINUTE.ticks(), async () => leftUndone)),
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
});
