import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { INestApplication, Logger, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DiscoveryModule } from '@nestjs/core';
import { EMPTY, Observable, Subject } from 'rxjs';
import {
  Checkpoint,
  CheckpointConflictError,
  CheckpointedProcessor,
  CheckpointedProjection,
  Checkpoints,
  DomainEvent,
  EventHandler,
  Events,
  EventStoreUnreachableError,
  InMemoryCheckpoint,
  InMemoryCheckpoints,
  InMemoryEventStore,
  Lineage,
  Poke,
  Processor,
  Progress,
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

class SpyCheckpoints implements Checkpoints {
  private count = 0;

  constructor(private readonly checkpoints: Checkpoints) {}

  progress(): Promise<Progress> {
    this.count++;
    return this.checkpoints.progress();
  }

  reads(): number {
    return this.count;
  }
}

type Consumer = Type<EventHandler>;

class RunningSubscriptions {
  private appended = 0;
  private closed = false;

  private constructor(
    private readonly app: INestApplication,
    readonly store: InMemoryEventStore,
  ) {}

  static async unpolled(options: Options = {}): Promise<RunningSubscriptions> {
    return RunningSubscriptions.start(() => PollSchedule.never(), options);
  }

  static async pokedByTheStore(options: Options & { backstop?: number } = {}): Promise<RunningSubscriptions> {
    return RunningSubscriptions.settled((store) => PollSchedule.pokedWithBackstop(store.notifications(), options.backstop), options);
  }

  static async pokedBy(pokes: Observable<Poke>, options: Options = {}): Promise<RunningSubscriptions> {
    return RunningSubscriptions.settled(() => PollSchedule.pokedWithBackstop(pokes), options);
  }

  static async ticking(
    checkpoints: InMemoryCheckpoints,
    { readThrough = checkpoints, ...options }: Options & { readThrough?: Checkpoints } = {},
  ): Promise<RunningSubscriptions> {
    return RunningSubscriptions.settled((store) => PollSchedule.pokedWithTicks(store.notifications(), readThrough), {
      ...options,
      checkpoints: (name) => checkpoints.named(name),
    });
  }

  static async onTheBackstopOnly(options: Options & { backstop?: number } = {}): Promise<RunningSubscriptions> {
    return RunningSubscriptions.settled(() => PollSchedule.pokedWithBackstop(EMPTY, options.backstop), options);
  }

  private static async settled(schedule: Schedule, options: Options): Promise<RunningSubscriptions> {
    vi.useFakeTimers();
    const running = await RunningSubscriptions.start(schedule, options);
    await running.settle();
    return running;
  }

  private static async start(
    schedule: Schedule,
    { store = new InMemoryEventStore(), consumers = [FakeProjection], logger = new FakeLogger(), checkpoints }: Options,
  ): Promise<RunningSubscriptions> {
    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      providers: [
        Subscriptions,
        Lineage,
        ...consumers,
        { provide: Events, useValue: store },
        { provide: PollSchedule, useValue: schedule(store) },
        { provide: Logger, useValue: logger },
        ...(checkpoints ? [{ provide: CHECKPOINT_FACTORY, useValue: checkpoints }] : []),
      ],
    }).compile();
    const app = moduleRef.createNestApplication();
    await app.init();
    const running = new RunningSubscriptions(app, store);
    onTestFinished(() => running.shutDown());
    return running;
  }

  subscriptions(): Subscriptions {
    return this.app.get(Subscriptions);
  }

  projection(): FakeProjection {
    return this.app.get(FakeProjection);
  }

  consumer<T>(type: Type<T>): T {
    return this.app.get(type);
  }

  secondsSinceEachPolled(): Record<string, number> {
    return Object.fromEntries(
      this.subscriptions()
        .status()
        .map(({ name, secondsSinceLastPoll }) => [name, secondsSinceLastPoll]),
    );
  }

  async append(event: DomainEvent): Promise<void> {
    await this.store.append('stream-1', [event], this.appended++);
    await this.settle();
  }

  async settle(): Promise<void> {
    await vi.advanceTimersByTimeAsync(0);
  }

  async waitFor(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
  }

  async shutDown(): Promise<void> {
    if (!this.closed) {
      this.closed = true;
      await this.app.close();
    }
  }
}

type Schedule = (store: InMemoryEventStore) => PollSchedule;

interface Options {
  store?: InMemoryEventStore;
  consumers?: Consumer[];
  logger?: FakeLogger;
  checkpoints?: (name: string) => Checkpoint;
}

describe('Subscriptions', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('fails fast when two projections share a checkpoint name', async () => {
    await expect(RunningSubscriptions.unpolled({ consumers: [StorefrontProjection, CollidingProjection] })).rejects.toThrow(
      DuplicateCheckpointError,
    );
  });

  it('delivers an event on the backstop when nothing pokes', async () => {
    const running = await RunningSubscriptions.onTheBackstopOnly({ backstop: 30_000 });

    await running.append(thing());
    await running.waitFor(30_000);

    expect(running.projection().handledPositions()).toEqual([1]);
  });

  it('delivers an appended event at once when the store pokes', async () => {
    const running = await RunningSubscriptions.pokedByTheStore();

    await running.append(thing());

    expect(running.projection().handledPositions()).toEqual([1]);
  });

  it('wakes only the subscriptions that handle the type a poke names', async () => {
    const pokes = new Subject<Poke>();
    const store = new InMemoryEventStore();
    const checkpoints = new InMemoryCheckpoints(store);
    const running = await RunningSubscriptions.pokedBy(pokes, {
      store,
      consumers: [FakeProjection, StorefrontProjection],
      checkpoints: (name) => checkpoints.named(name),
    });
    await running.append(thing());

    pokes.next(Poke.forType('Thing'));
    await running.settle();

    const progress = await checkpoints.progress();
    expect(['fake-projection', 'storefront'].filter((name) => progress.isBehind(name))).toEqual(['storefront']);
  });

  it('wakes every subscription on a poke that names no type', async () => {
    const pokes = new Subject<Poke>();
    const store = new InMemoryEventStore();
    const checkpoints = new InMemoryCheckpoints(store);
    const running = await RunningSubscriptions.pokedBy(pokes, {
      store,
      consumers: [FakeProjection, StorefrontProjection],
      checkpoints: (name) => checkpoints.named(name),
    });
    await running.append(thing());

    pokes.next(Poke.forEveryone());
    await running.settle();

    const progress = await checkpoints.progress();
    expect(['fake-projection', 'storefront'].filter((name) => progress.isBehind(name))).toEqual([]);
  });

  it('wakes only the subscriptions that handle an event appended to the in-memory store', async () => {
    const store = new InMemoryEventStore();
    const checkpoints = new InMemoryCheckpoints(store);
    const running = await RunningSubscriptions.pokedByTheStore({
      store,
      consumers: [FakeProjection, StorefrontProjection],
      checkpoints: (name) => checkpoints.named(name),
    });

    await running.append(thing());

    const progress = await checkpoints.progress();
    expect(['fake-projection', 'storefront'].filter((name) => progress.isBehind(name))).toEqual(['storefront']);
  });

  it('on a tick, wakes only the subscriptions behind the head of the log', async () => {
    const store = new InMemoryEventStore();
    const running = await RunningSubscriptions.ticking(new InMemoryCheckpoints(store), {
      store,
      consumers: [FakeProjection, StorefrontProjection],
    });
    await running.append(thing());

    await running.waitFor(60_000);

    expect(running.secondsSinceEachPolled()).toEqual({ 'fake-projection': 60, storefront: 0 });
  });

  it('on a quiet tick, reads the stored checkpoints once and wakes nobody', async () => {
    const store = new InMemoryEventStore();
    const checkpoints = new InMemoryCheckpoints(store);
    const spy = new SpyCheckpoints(checkpoints);
    const running = await RunningSubscriptions.ticking(checkpoints, {
      store,
      consumers: [FakeProjection, StorefrontProjection],
      readThrough: spy,
    });

    await running.waitFor(60_000);

    expect(spy.reads()).toBe(1);
    expect(running.secondsSinceEachPolled()).toEqual({ 'fake-projection': 60, storefront: 60 });
  });

  it('on a tick, resumes a projection whose checkpoint was reset with no event recorded since', async () => {
    const store = new InMemoryEventStore();
    const checkpoints = new InMemoryCheckpoints(store);
    const running = await RunningSubscriptions.ticking(checkpoints, { store });
    await running.append(thing());
    await running.projection().reset();
    await checkpoints.named('fake-projection').reset();

    await running.waitFor(60_000);

    expect(running.projection().handledPositions()).toEqual([1]);
  });

  it('delivers each event once, however often it is poked mid-read', async () => {
    const pokes = new Subject<Poke>();
    const running = await RunningSubscriptions.pokedBy(pokes);
    await running.append(thing());

    pokes.next(Poke.forEveryone());
    pokes.next(Poke.forEveryone());
    await running.settle();

    expect(running.projection().handledPositions()).toEqual([1]);
  });

  it('delivers an event appended mid-read at once, not on the backstop', async () => {
    const running = await RunningSubscriptions.pokedByTheStore({ backstop: 30_000 });
    running.projection().handleLater();
    await running.append(thing());

    await running.append(thing());
    running.projection().finishHandling();
    await running.settle();

    expect(running.projection().handledPositions()).toEqual([1, 2]);
  });

  it('delivers nothing once shut down', async () => {
    const running = await RunningSubscriptions.pokedByTheStore({ backstop: 30_000 });
    const projection = running.projection();

    await running.shutDown();
    await running.append(thing());
    await running.waitFor(60_000);

    expect(projection.handledPositions()).toEqual([]);
  });

  it('logs a failed read', async () => {
    const store = new InMemoryEventStore();
    const logger = new FakeLogger();
    store.goUnreachable();

    await RunningSubscriptions.onTheBackstopOnly({ store, logger });

    expect(logger.errors()).toContainEqual({
      message: 'Subscription poll failed',
      params: [expect.any(EventStoreUnreachableError)],
    });
  });

  it("reads again after the backoff's wait once a read has failed", async () => {
    const store = new InMemoryEventStore();
    store.goUnreachable();
    const running = await RunningSubscriptions.onTheBackstopOnly({ store });
    await running.append(thing());
    store.comeBack();

    await running.waitFor(backoff.after(1) - 1);
    expect(running.projection().handledPositions()).toEqual([]);

    await running.waitFor(2);
    expect(running.projection().handledPositions()).toEqual([1]);
  });

  it('waits longer after each consecutive failed read, as the backoff says', async () => {
    const store = new InMemoryEventStore();
    store.goUnreachable();
    const running = await RunningSubscriptions.onTheBackstopOnly({ store });
    await running.waitFor(backoff.after(1) + 1);
    await running.append(thing());
    store.comeBack();

    await running.waitFor(backoff.after(2) - 1);
    expect(running.projection().handledPositions()).toEqual([]);

    await running.waitFor(2);
    expect(running.projection().handledPositions()).toEqual([1]);
  });

  it('waits only the first wait again once a read has succeeded', async () => {
    const store = new InMemoryEventStore();
    store.goUnreachable();
    const running = await RunningSubscriptions.pokedByTheStore({ store });
    store.comeBack();
    await running.waitFor(backoff.after(1) + 1);

    store.goUnreachable();
    await running.append(thing());
    store.comeBack();

    await running.waitFor(backoff.after(1) + 1);
    expect(running.projection().handledPositions()).toEqual([1]);
  });

  it('drains the whole backlog in a single poll, not just one batch', async () => {
    const running = await RunningSubscriptions.unpolled({ store: storeHolding(250) });

    await running.subscriptions().drain();

    expect(running.projection().handled()).toHaveLength(250);
  });

  it('yields to a concurrent writer rather than failing a drain', async () => {
    const running = await RunningSubscriptions.unpolled({ store: storeHolding(1), checkpoints: (name) => new StubCheckpoint(name) });

    await expect(running.subscriptions().drain()).resolves.toBeUndefined();
  });

  it('yields to a concurrent writer rather than failing a rebuild', async () => {
    const running = await RunningSubscriptions.unpolled({ store: storeHolding(1), checkpoints: (name) => new StubCheckpoint(name) });

    await expect(running.subscriptions().rebuild('fake-projection')).resolves.toBeUndefined();
  });

  it('rebuilds a projection: clears its read model and replays from zero', async () => {
    const store = storeHolding(3);
    const running = await RunningSubscriptions.unpolled({ store });
    await running.subscriptions().drain();
    const [stale] = await store.loadFrom(0, 1);
    await running.projection().handle(stale);
    expect(running.projection().handled()).toHaveLength(4);

    await running.subscriptions().rebuild('fake-projection');

    expect(running.projection().handledPositions()).toEqual([1, 2, 3]);
  });

  it('refuses to replay a processor — re-running commands would duplicate side effects', async () => {
    const running = await RunningSubscriptions.unpolled({ store: storeHolding(1), consumers: [SideEffectProcessor] });
    await running.subscriptions().drain();

    await expect(running.subscriptions().rebuild('side-effect')).rejects.toThrow(ProcessorNotReplayableError);
    expect(running.consumer(SideEffectProcessor).handled()).toHaveLength(1);
  });

  it('rejects a rebuild of an unknown subscription', async () => {
    const running = await RunningSubscriptions.unpolled();

    await expect(running.subscriptions().rebuild('nope')).rejects.toThrow(UnknownSubscriptionError);
  });

  it('builds every checkpoint through CHECKPOINT_FACTORY', async () => {
    const names: string[] = [];

    await RunningSubscriptions.unpolled({
      consumers: [StorefrontProjection, FakeProjection],
      checkpoints: (name) => {
        names.push(name);
        return new InMemoryCheckpoint(name);
      },
    });

    expect([...names].sort()).toEqual(['fake-projection', 'storefront']);
  });
});
