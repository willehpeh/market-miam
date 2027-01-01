import { WorkInFlight } from '../shutdown/work-in-flight';
import { Clock, DateClock } from '@market-miam/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DiscoveryModule } from '@nestjs/core';
import request from 'supertest';
import { asyncScheduler, EMPTY } from 'rxjs';
import {
  Checkpoint,
  CheckpointConflictError,
  Checkpoints,
  InMemoryCheckpoints,
  Progress,
  CheckpointedProcessor,
  CheckpointedProjection,
  EventHandler,
  EventPage,
  Events,
  CurrentLineage,
  Processor,
  Projection,
  StoredEvent,
  FailedEvents,
  InMemoryFailedEvents,
  Outages,
  CommandGateway,
} from '@market-miam/event-sourcing';
import { registerSpanCapture } from '../testing/span-capture';
import { Subscriptions } from '../event-sourcing/subscriptions';
import { PollSchedule } from '../event-sourcing/poll-schedule';
import { HealthController } from './health.controller';
import { SWEEP_SCHEDULER } from '../sweeps/sweep-scheduler';
import { Sweeps } from '../sweeps/sweeps';
import { StubCommandGateway } from '../testing/stub-command-gateway';

const exporter = registerSpanCapture();

const shipEvent: StoredEvent = {
  id: 'e1',
  type: 'Ship',
  payload: {},
  version: 1,
  streamId: 'stream',
  streamPosition: 1,
  globalPosition: 1,
  timestamp: 0,
};

const oneShipEvent: Events = {
  head: () => Promise.resolve(1),
  at: () => Promise.resolve(shipEvent),
  page: (_eventTypes, after) => Promise.resolve(after < 1 ? new EventPage([shipEvent], 1) : new EventPage([], after)),
};

class StripeUnreachableError extends Error {}

class StubCheckpoint implements Checkpoint {
  constructor(private readonly name: string) {}

  read(): Promise<number> {
    return Promise.resolve(0);
  }

  advance(from: number): Promise<void> {
    return Promise.reject(new CheckpointConflictError(this.name, from));
  }

  reset(): Promise<void> {
    return Promise.resolve();
  }
}

class Handler implements EventHandler {
  constructor(private readonly types: string[], public behave: () => Promise<void> = () => Promise.resolve()) {}

  eventTypes(): string[] {
    return this.types;
  }

  handle(): Promise<void> {
    return this.behave();
  }

  reset(): Promise<void> {
    return Promise.resolve();
  }
}

@CheckpointedProcessor('shipper')
class Shipper extends Handler implements Processor {
  constructor() {
    super(['Ship']);
  }

  async process(): Promise<never[]> {
    await this.handle();
    return [];
  }
}

@CheckpointedProjection('viewer')
class Viewer extends Handler implements Projection {
  constructor() {
    super(['Ship']);
  }
}

// One window comfortably covers any capped backoff between consecutive failures.
const BACKOFF_CAP_MS = 30_000;

// Mirrors HealthController's own threshold; the route owns the policy, this only has to
// step over it — strictly over, since the route treats sitting exactly on the threshold
// as still alive.
const SILENCE_THRESHOLD_MS = 900_000;
const PAST_SILENCE_MS = SILENCE_THRESHOLD_MS + 60_000;

// PollSchedule.pokedWithBackstop's default. The worst a healthy consumer can read is one
// whole interval, which is what the threshold above has to clear.
const BACKSTOP_MS = 300_000;

type StatusBody = { subscriptions: { name: string; consecutiveFailures: number; secondsSinceLastPoll: number }[] };

const subscriptionNamed = (body: StatusBody, name: string) =>
  body.subscriptions.find(subscription => subscription.name === name);

class StubCheckpoints implements Checkpoints {
  private readonly others = new InMemoryCheckpoints(oneShipEvent);

  constructor(private readonly yieldingToAnotherWriter?: string) {}

  named(name: string): Checkpoint {
    return name === this.yieldingToAnotherWriter ? new StubCheckpoint(name) : this.others.named(name);
  }

  progress(): Promise<Progress> {
    return this.others.progress();
  }
}

const SHUTDOWN_LIMIT_MS = 25_000;

describe('Stuck-subscription health', () => {
  let app: INestApplication;

  beforeEach(() => {
    vi.useFakeTimers();
    exporter.reset();
  });

  afterEach(async () => {
    const closed = app.close();
    await vi.advanceTimersByTimeAsync(SHUTDOWN_LIMIT_MS);
    await closed;
    vi.useRealTimers();
  });

  async function boot({ yieldingToAnotherWriter }: { yieldingToAnotherWriter?: string } = {}): Promise<INestApplication> {
    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      controllers: [HealthController],
      providers: [
        Subscriptions,
        WorkInFlight,
        Sweeps,
        { provide: SWEEP_SCHEDULER, useValue: asyncScheduler },
        CurrentLineage,
        Shipper,
        Viewer,
        { provide: Events, useValue: oneShipEvent },
        { provide: PollSchedule, useValue: PollSchedule.pokedWithBackstop(EMPTY) },
        { provide: FailedEvents, useValue: new InMemoryFailedEvents() },
        { provide: Outages, useValue: Outages.of(StripeUnreachableError) },
        { provide: CommandGateway, useValue: new StubCommandGateway() },
        { provide: Clock, useValue: new DateClock() },
        { provide: Checkpoints, useValue: new StubCheckpoints(yieldingToAnotherWriter) },
        { provide: Logger, useValue: { log: () => undefined, error: () => undefined } },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    return app;
  }

  // The behaviour under test must be in place before the first poke fires — the stub is
  // swapped after boot, so nothing may poll until the test says so. Each window is wide
  // enough for one whole fail-and-retry cycle at any backoff depth.
  const failuresOf = async (expected: number) => {
    await vi.advanceTimersByTimeAsync(0);
    for (let i = 1; i < expected; i++) {
      await vi.advanceTimersByTimeAsync(BACKOFF_CAP_MS);
    }
  };

  it('reports ok while every subscription makes progress', async () => {
    await boot();
    await vi.advanceTimersByTimeAsync(0);

    const response = await request(app.getHttpServer()).get('/health').expect(200);

    expect(response.body).toEqual({
      status: 'ok',
      subscriptions: [
        { name: 'shipper', kind: 'processor', consecutiveFailures: 0, secondsSinceLastPoll: 0 },
        { name: 'viewer', kind: 'projection', consecutiveFailures: 0, secondsSinceLastPoll: 0 },
      ],
      sweeps: [],
    });
  });

  // The page condition, matching the trigger the free tier cannot hold: a processor
  // failing more than five consecutive polls is stuck, and an external monitor polling
  // this route is what pages. Only an outage lasts that long: any other failing event is
  // set aside on its seventh try.
  it('goes unavailable once a processor is stuck in an outage', async () => {
    await boot();
    app.get(Shipper).behave = () => Promise.reject(new StripeUnreachableError());

    await failuresOf(6);

    const response = await request(app.getHttpServer()).get('/health').expect(503);
    expect(response.body.status).toBe('stuck');
    expect(response.body.subscriptions).toContainEqual(
      { name: 'shipper', kind: 'processor', consecutiveFailures: expect.any(Number), secondsSinceLastPoll: expect.any(Number) },
    );
  });

  it('goes unavailable while an event is set aside, though its processor has moved on', async () => {
    await boot();
    app.get(Shipper).behave = () => Promise.reject(new Error('side effect boom'));

    await failuresOf(7);

    const response = await request(app.getHttpServer()).get('/health').expect(503);
    expect(response.body.status).toBe('events-set-aside');
  });

  it('goes unavailable once a projection is stuck: its event is never set aside, so its view waits for a fix', async () => {
    await boot();
    app.get(Viewer).behave = () => Promise.reject(new Error('view boom'));

    await failuresOf(7);

    const response = await request(app.getHttpServer()).get('/health').expect(503);
    expect(response.body.status).toBe('stuck');
    expect(subscriptionNamed(response.body, 'viewer')?.consecutiveFailures).toBeGreaterThan(5);
  });

  it('clears the count once a poll succeeds again', async () => {
    await boot();
    let failures = 0;
    app.get(Shipper).behave = () =>
      failures++ < 2 ? Promise.reject(new Error('transient')) : Promise.resolve();

    await failuresOf(6);

    const response = await request(app.getHttpServer()).get('/health').expect(200);
    expect(response.body.subscriptions).toContainEqual(
      { name: 'shipper', kind: 'processor', consecutiveFailures: 0, secondsSinceLastPoll: expect.any(Number) },
    );
  });

  // A checkpoint conflict is a concurrent writer, not a failure — a deploy overlap must
  // not page anyone.
  it('does not count yielding to a concurrent writer', async () => {
    await boot({ yieldingToAnotherWriter: 'shipper' });

    await failuresOf(6);

    const response = await request(app.getHttpServer()).get('/health').expect(200);
    expect(response.body.subscriptions).toContainEqual(
      { name: 'shipper', kind: 'processor', consecutiveFailures: 0, secondsSinceLastPoll: expect.any(Number) },
    );
  });

  // The gap ADR 0050 left open, from the health route's side: a poll that hangs never
  // rejects, so retry() never engages and consecutiveFailures stays 0 forever while
  // every later poke waits behind it. Counting failures cannot tell "never failed"
  // apart from "never ran" — only elapsed time can.
  it('goes unavailable once a processor has stopped completing polls at all', async () => {
    await boot();
    app.get(Shipper).behave = () => new Promise<void>(() => undefined);

    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(PAST_SILENCE_MS);

    const response = await request(app.getHttpServer()).get('/health').expect(503);
    expect(response.body.status).toBe('stuck');
    const shipper = subscriptionNamed(response.body, 'shipper');
    expect(shipper?.consecutiveFailures).toBe(0);
    expect(shipper?.secondsSinceLastPoll).toBeGreaterThan(SILENCE_THRESHOLD_MS / 1000);
  });

  it('goes unavailable once a projection has stopped completing polls at all', async () => {
    await boot();
    app.get(Viewer).behave = () => new Promise<void>(() => undefined);

    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(PAST_SILENCE_MS);

    const response = await request(app.getHttpServer()).get('/health').expect(503);
    expect(response.body.status).toBe('stuck');
    expect(subscriptionNamed(response.body, 'viewer')?.secondsSinceLastPoll)
      .toBeGreaterThan(SILENCE_THRESHOLD_MS / 1000);
  });

  // The threshold's one real constraint: it sits above the poll schedule's backstop, so a
  // subscription with nothing to do — no pokes at all, waking only on the timer — is idle,
  // not silent. Landing between two ticks is the worst case, and one whole interval is as
  // stale as healthy ever gets however long the stretch runs.
  it('stays ok through a long idle stretch driven only by the backstop', async () => {
    await boot();

    await vi.advanceTimersByTimeAsync(PAST_SILENCE_MS * 2);

    const response = await request(app.getHttpServer()).get('/health').expect(200);
    expect(subscriptionNamed(response.body, 'shipper')?.secondsSinceLastPoll)
      .toBeLessThanOrEqual(BACKSTOP_MS / 1000);
  });

  // A yield is a completed cycle, not a missed one: the consumer polled, found another
  // writer holding the position, and stopped. Conflicts must not page by the silence
  // route any more than they do by the failure count.
  it('does not go silent while only yielding to a concurrent writer', async () => {
    await boot({ yieldingToAnotherWriter: 'shipper' });

    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(PAST_SILENCE_MS);

    const response = await request(app.getHttpServer()).get('/health').expect(200);
    expect(subscriptionNamed(response.body, 'shipper')?.consecutiveFailures).toBe(0);
  });

  // The durable record (O11Y-PLAN step 5): a zero-duration error span per failed poll,
  // from the only seam that knows recovery depth — trigger-ready if a slot ever frees.
  it('emits a wide error span per failed poll', async () => {
    await boot();
    app.get(Shipper).behave = () => Promise.reject(new Error('side effect boom'));

    await failuresOf(2);

    const spans = exporter.getFinishedSpans().filter(span => span.name === 'subscription poll failed');
    expect(spans.length).toBeGreaterThanOrEqual(1);
    const last = spans[spans.length - 1];
    expect(last.attributes).toMatchObject({
      'subscription.name': 'shipper',
      'subscription.kind': 'processor',
      'subscription.retry_count': expect.any(Number),
      'exception.slug': 'subscription-poll-failed',
    });
    expect(last.attributes['subscription.retry_count']).toBeGreaterThanOrEqual(1);
    expect(last.status.code).toBe(2);
    expect(last.events.some(event => event.name === 'exception')).toBe(true);
  });
});
