import { afterEach, describe, expect, it, vi } from 'vitest';
import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DiscoveryModule } from '@nestjs/core';
import { EMPTY, Subject } from 'rxjs';
import {
  Checkpoint,
  CheckpointConflictError,
  CheckpointedProcessor,
  CheckpointedProjection,
  DomainEvent,
  EventHandler,
  Events,
  EventStoreUnreachableError,
  InMemoryCheckpoint,
  InMemoryEventStore,
  Lineage,
  Processor,
  Projection,
  StoredEvent,
} from '@market-miam/event-sourcing';
import { Subscriptions, CHECKPOINT_FACTORY } from './subscriptions';
import { DuplicateCheckpointError } from './duplicate-checkpoint.error';
import { PollSchedule } from './poll-schedule';
import { ProcessorNotReplayableError } from './processor-not-replayable.error';
import { RetryBackoff } from './retry-backoff';
import { UnknownSubscriptionError } from './unknown-subscription.error';
import { FakeLogger } from '../testing/fake-logger';
import { FakeEventHandler } from '@market-miam/testing';

class StubEventHandler implements EventHandler {
  eventTypes(): string[] {
    return [];
  }

  handle(): Promise<void> {
    return Promise.resolve();
  }

  reset(): Promise<void> {
    return Promise.resolve();
  }
}

@CheckpointedProjection('storefront')
class StorefrontProjection extends StubEventHandler implements Projection {}

@CheckpointedProjection('storefront')
class CollidingProjection extends StubEventHandler implements Projection {}

@CheckpointedProjection('fake-projection')
class FakeProjection implements Projection {
  private readonly recorded = new FakeEventHandler(['Thing']);
  private finished: Promise<void> = Promise.resolve();
  private finish: () => void = () => undefined;

  handleLater(): void {
    this.finished = new Promise((resolve) => (this.finish = resolve));
  }

  finishHandling(): void {
    this.finish();
  }

  eventTypes(): string[] {
    return this.recorded.eventTypes();
  }

  async handle(event: StoredEvent): Promise<void> {
    await this.finished;
    return this.recorded.handle(event);
  }

  reset(): Promise<void> {
    return this.recorded.reset();
  }

  handled(): StoredEvent[] {
    return this.recorded.handled();
  }

  handledPositions(): number[] {
    return this.handled().map(({ globalPosition }) => globalPosition);
  }
}

const thing = (): DomainEvent => ({ type: 'Thing', payload: {}, version: 1 });

@CheckpointedProjection('slow-projection')
class SlowRecorder implements Projection {
  private readonly recorded = new FakeEventHandler(['Thing']);
  private held: Promise<void> = Promise.resolve();
  private release: () => void = () => undefined;

  holdNextEvent(): void {
    this.held = new Promise((resolve) => (this.release = resolve));
  }

  releaseHeldEvent(): void {
    this.release();
  }

  eventTypes(): string[] {
    return this.recorded.eventTypes();
  }

  async handle(event: StoredEvent): Promise<void> {
    await this.held;
    return this.recorded.handle(event);
  }

  reset(): Promise<void> {
    return Promise.resolve();
  }

  handledPositions(): number[] {
    return this.recorded.handled().map(({ globalPosition }) => globalPosition);
  }
}

const backoff = new RetryBackoff();

@CheckpointedProcessor('side-effect')
class SideEffectProcessor implements Processor {
  private readonly effects = new FakeEventHandler(['Thing']);

  eventTypes(): string[] {
    return this.effects.eventTypes();
  }

  handle(event: StoredEvent): Promise<void> {
    return this.effects.handle(event);
  }

  handled(): StoredEvent[] {
    return this.effects.handled();
  }
}

const storeHolding = (count: number): InMemoryEventStore => {
  const store = new InMemoryEventStore();
  store.seedWith('stream-1', Array.from({ length: count }, thing));
  return store;
};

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

describe('Subscriptions', () => {
  let app: INestApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
    vi.useRealTimers();
  });

  async function startProjection(store: InMemoryEventStore, schedule: PollSchedule, logger = new FakeLogger()): Promise<FakeProjection> {
    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      providers: [
        Subscriptions,
        Lineage,
        FakeProjection,
        { provide: Events, useValue: store },
        { provide: PollSchedule, useValue: schedule },
        { provide: Logger, useValue: logger },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
    return app.get(FakeProjection);
  }

  it('fails fast when two projections share a checkpoint name', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      providers: [
        Subscriptions,
        Lineage,
        StorefrontProjection,
        CollidingProjection,
        { provide: Events, useValue: new InMemoryEventStore() },
        { provide: PollSchedule, useValue: PollSchedule.never() },
      ],
    }).compile();

    await expect(moduleRef.createNestApplication().init()).rejects.toThrow(DuplicateCheckpointError);
  });

  it('delivers an event on the backstop when nothing pokes', async () => {
    vi.useFakeTimers();
    const store = new InMemoryEventStore();
    const projection = await startProjection(store, PollSchedule.pokedWithBackstop(EMPTY, 30_000));
    await vi.advanceTimersByTimeAsync(0);

    await store.append('stream-1', [thing()], 0);
    await vi.advanceTimersByTimeAsync(30_000);

    expect(projection.handledPositions()).toEqual([1]);
  });

  it('delivers an appended event at once when the store pokes', async () => {
    vi.useFakeTimers();
    const store = new InMemoryEventStore();
    const projection = await startProjection(store, PollSchedule.pokedWithBackstop(store.notifications()));
    await vi.advanceTimersByTimeAsync(0);

    await store.append('stream-1', [thing()], 0);
    await vi.advanceTimersByTimeAsync(0);

    expect(projection.handledPositions()).toEqual([1]);
  });

  it('delivers each event once, however often it is poked mid-read', async () => {
    vi.useFakeTimers();
    const store = new InMemoryEventStore();
    const pokes = new Subject<void>();
    const projection = await startProjection(store, PollSchedule.pokedWithBackstop(pokes));
    await vi.advanceTimersByTimeAsync(0);
    await store.append('stream-1', [thing()], 0);

    pokes.next();
    pokes.next();
    await vi.advanceTimersByTimeAsync(0);

    expect(projection.handledPositions()).toEqual([1]);
  });

  it('delivers an event appended mid-read at once, not on the backstop', async () => {
    vi.useFakeTimers();
    const store = new InMemoryEventStore();
    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      providers: [
        Subscriptions,
        Lineage,
        SlowRecorder,
        { provide: Events, useValue: store },
        { provide: PollSchedule, useValue: PollSchedule.pokedWithBackstop(store.notifications(), 30_000) },
        { provide: Logger, useValue: new FakeLogger() },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    const recorder = app.get(SlowRecorder);
    await vi.advanceTimersByTimeAsync(0);
    recorder.holdNextEvent();
    await store.append('stream-1', [thing()], 0);
    await vi.advanceTimersByTimeAsync(0);

    await store.append('stream-1', [thing()], 1);
    recorder.releaseHeldEvent();
    await vi.advanceTimersByTimeAsync(0);

    expect(recorder.handledPositions()).toEqual([1, 2]);
  });

  it('delivers nothing once shut down', async () => {
    vi.useFakeTimers();
    const store = new InMemoryEventStore();
    const projection = await startProjection(store, PollSchedule.pokedWithBackstop(store.notifications(), 30_000));
    await vi.advanceTimersByTimeAsync(0);

    await app?.close();
    app = undefined;
    await store.append('stream-1', [thing()], 0);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(projection.handledPositions()).toEqual([]);
  });

  it('logs a failed read', async () => {
    vi.useFakeTimers();
    const store = new InMemoryEventStore();
    const logger = new FakeLogger();
    store.goUnreachable();
    await startProjection(store, PollSchedule.pokedWithBackstop(EMPTY), logger);

    await vi.advanceTimersByTimeAsync(0);

    expect(logger.errors()).toContainEqual({
      message: 'Subscription poll failed',
      params: [expect.any(EventStoreUnreachableError)],
    });
  });

  it("reads again after the backoff's wait once a read has failed", async () => {
    vi.useFakeTimers();
    const store = new InMemoryEventStore();
    store.goUnreachable();
    const projection = await startProjection(store, PollSchedule.pokedWithBackstop(EMPTY));
    await vi.advanceTimersByTimeAsync(0);
    await store.append('stream-1', [thing()], 0);
    store.comeBack();

    await vi.advanceTimersByTimeAsync(backoff.after(1) - 1);
    expect(projection.handledPositions()).toEqual([]);

    await vi.advanceTimersByTimeAsync(2);
    expect(projection.handledPositions()).toEqual([1]);
  });

  it('waits longer after each consecutive failed read, as the backoff says', async () => {
    vi.useFakeTimers();
    const store = new InMemoryEventStore();
    store.goUnreachable();
    const projection = await startProjection(store, PollSchedule.pokedWithBackstop(EMPTY));
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(backoff.after(1) + 1);
    await store.append('stream-1', [thing()], 0);
    store.comeBack();

    await vi.advanceTimersByTimeAsync(backoff.after(2) - 1);
    expect(projection.handledPositions()).toEqual([]);

    await vi.advanceTimersByTimeAsync(2);
    expect(projection.handledPositions()).toEqual([1]);
  });

  it('waits only the first wait again once a read has succeeded', async () => {
    vi.useFakeTimers();
    const store = new InMemoryEventStore();
    store.goUnreachable();
    const projection = await startProjection(store, PollSchedule.pokedWithBackstop(store.notifications()));
    await vi.advanceTimersByTimeAsync(0);
    store.comeBack();
    await vi.advanceTimersByTimeAsync(backoff.after(1) + 1);

    store.goUnreachable();
    await store.append('stream-1', [thing()], 0);
    await vi.advanceTimersByTimeAsync(0);
    store.comeBack();

    await vi.advanceTimersByTimeAsync(backoff.after(1) + 1);
    expect(projection.handledPositions()).toEqual([1]);
  });

  it('drains the whole backlog in a single poll, not just one batch', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      providers: [
        Subscriptions,
        Lineage,
        FakeProjection,
        { provide: Events, useValue: storeHolding(250) },
        { provide: PollSchedule, useValue: PollSchedule.never() },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
    await app.get(Subscriptions).drain();

    expect(app.get(FakeProjection).handled()).toHaveLength(250);
  });

  it('yields to a concurrent writer rather than failing a drain', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      providers: [
        Subscriptions,
        Lineage,
        FakeProjection,
        { provide: Events, useValue: storeHolding(1) },
        { provide: PollSchedule, useValue: PollSchedule.never() },
        { provide: CHECKPOINT_FACTORY, useValue: (name: string) => new StubCheckpoint(name) },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    await expect(app.get(Subscriptions).drain()).resolves.toBeUndefined();
  });

  it('yields to a concurrent writer rather than failing a rebuild', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      providers: [
        Subscriptions,
        Lineage,
        FakeProjection,
        { provide: Events, useValue: storeHolding(1) },
        { provide: PollSchedule, useValue: PollSchedule.never() },
        { provide: CHECKPOINT_FACTORY, useValue: (name: string) => new StubCheckpoint(name) },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    await expect(app.get(Subscriptions).rebuild('fake-projection')).resolves.toBeUndefined();
  });

  it('rebuilds a projection: clears its read model and replays from zero', async () => {
    const store = storeHolding(3);

    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      providers: [
        Subscriptions,
        Lineage,
        FakeProjection,
        { provide: Events, useValue: store },
        { provide: PollSchedule, useValue: PollSchedule.never() },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
    const subscriptions = app.get(Subscriptions);
    await subscriptions.drain();

    const projection = app.get(FakeProjection);
    const [stale] = await store.loadFrom(0, 1);
    await projection.handle(stale);
    expect(projection.handled()).toHaveLength(4);

    await subscriptions.rebuild('fake-projection');

    expect(projection.handledPositions()).toEqual([1, 2, 3]);
  });

  it('refuses to replay a processor — re-running commands would duplicate side effects', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      providers: [
        Subscriptions,
        Lineage,
        SideEffectProcessor,
        { provide: Events, useValue: storeHolding(1) },
        { provide: PollSchedule, useValue: PollSchedule.never() },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
    const subscriptions = app.get(Subscriptions);
    await subscriptions.drain();

    await expect(subscriptions.rebuild('side-effect')).rejects.toThrow(ProcessorNotReplayableError);
    expect(app.get(SideEffectProcessor).handled()).toHaveLength(1);
  });

  it('rejects a rebuild of an unknown subscription', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      providers: [
        Subscriptions,
        Lineage,
        FakeProjection,
        { provide: Events, useValue: new InMemoryEventStore() },
        { provide: PollSchedule, useValue: PollSchedule.never() },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    await expect(app.get(Subscriptions).rebuild('nope')).rejects.toThrow(UnknownSubscriptionError);
  });

  it('builds every checkpoint through CHECKPOINT_FACTORY', async () => {
    const names: string[] = [];
    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      providers: [
        Subscriptions,
        Lineage,
        StorefrontProjection,
        FakeProjection,
        { provide: Events, useValue: new InMemoryEventStore() },
        { provide: PollSchedule, useValue: PollSchedule.never() },
        {
          provide: CHECKPOINT_FACTORY,
          useValue: (name: string) => {
            names.push(name);
            return new InMemoryCheckpoint(name);
          },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    expect([...names].sort()).toEqual(['fake-projection', 'storefront']);
  });
});
