import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { INestApplication, Logger, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DiscoveryModule } from '@nestjs/core';
import { Command } from '@nestjs/cqrs';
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
  InMemoryFailedEvents,
  InMemoryUnitOfWork,
  FailedEvents,
  Outages,
  CurrentLineage,
  Poke,
  Processor,
  Progress,
  Projection,
  StoredEvent,
  CommandGateway,
  Subscriber,
  UnitOfWork,
} from '@market-miam/event-sourcing';
import { Subscriptions } from './subscriptions';
import { WorkInFlight } from '../shutdown/work-in-flight';
import { DuplicateCheckpointError } from './duplicate-checkpoint.error';
import { PollSchedule } from './poll-schedule';
import { ProcessorNotReplayableError } from './processor-not-replayable.error';
import { RetryBackoff } from './retry-backoff';
import { UnknownSubscriptionError } from './unknown-subscription.error';
import { FakeLogger } from '../testing/fake-logger';
import { FakeEventHandler } from '@market-miam/testing';
import { Clock, DateClock } from '@market-miam/common';
import { StubCommandGateway } from '../testing/stub-command-gateway';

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

  failOn(streamId: string): void {
    this.recorded.failOn(streamId);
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

const A_MINUTE_OF_TRIES = [1, 2, 3, 4, 5, 6].reduce((waited, retry) => waited + backoff.after(retry), 1000);

@CheckpointedProcessor('side-effect')
class SideEffectProcessor implements Processor {
  private readonly effects = new FakeEventHandler(['Thing']);

  eventTypes(): string[] {
    return this.effects.eventTypes();
  }

  async process(event: StoredEvent): Promise<never[]> {
    await this.effects.handle(event);
    return [];
  }

  failOn(streamId: string): void {
    this.effects.failOn(streamId);
  }

  handled(): StoredEvent[] {
    return this.effects.handled();
  }

  handledStreams(): string[] {
    return this.handled().map(({ streamId }) => streamId);
  }
}

const storeOf = (count: number): InMemoryEventStore => {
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

  named(name: string): Checkpoint {
    return this.checkpoints.named(name);
  }

  progress(): Promise<Progress> {
    this.count++;
    return this.checkpoints.progress();
  }

  reads(): number {
    return this.count;
  }
}

class NoteThing extends Command<void> {}

@CheckpointedProcessor('notes-things')
class NotesThings implements Processor {
  eventTypes(): string[] {
    return ['Thing'];
  }

  process(): Promise<Command<unknown>[]> {
    return Promise.resolve([new NoteThing()]);
  }
}

type Consumer = Type<Subscriber>;

class RunningSubscriptions {
  private appended = 0;
  private closed = false;

  private constructor(
    private readonly app: INestApplication,
    readonly store: InMemoryEventStore,
    private readonly checkpoints: InMemoryCheckpoints,
    private readonly readCheckpoints: SpyCheckpoints,
  ) {}

  static async unpolled(options: Options = {}): Promise<RunningSubscriptions> {
    return RunningSubscriptions.start(() => PollSchedule.never(), options);
  }

  static async pokedByTheStore(options: Options & { backstop?: number } = {}): Promise<RunningSubscriptions> {
    return RunningSubscriptions.settled(({ store }) => PollSchedule.pokedWithBackstop(store.notifications(), options.backstop), options);
  }

  static async pokedBy(pokes: Observable<Poke>, options: Options = {}): Promise<RunningSubscriptions> {
    return RunningSubscriptions.settled(() => PollSchedule.pokedWithBackstop(pokes), options);
  }

  static async ticking(options: Options = {}): Promise<RunningSubscriptions> {
    return RunningSubscriptions.settled(
      ({ store, readCheckpoints }) => PollSchedule.pokedWithTicks(store.notifications(), readCheckpoints),
      options,
    );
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
    {
      store = new InMemoryEventStore(),
      consumers = [FakeProjection],
      logger = new FakeLogger(),
      checkpoints = new InMemoryCheckpoints(store),
      checkpointFactory = (name) => checkpoints.named(name),
      failedEvents = new InMemoryFailedEvents(),
      unitOfWork = UnitOfWork.none(),
      commands = new StubCommandGateway(),
    }: Options & { checkpoints?: InMemoryCheckpoints },
  ): Promise<RunningSubscriptions> {
    const readCheckpoints = new SpyCheckpoints(checkpoints);
    const moduleRef = await Test.createTestingModule({
      imports: [DiscoveryModule],
      providers: [
        Subscriptions,
        WorkInFlight,
        CurrentLineage,
        ...consumers,
        { provide: Events, useValue: store },
        { provide: PollSchedule, useValue: schedule({ store, readCheckpoints }) },
        { provide: Logger, useValue: logger },
        { provide: Checkpoints, useValue: { named: checkpointFactory, progress: () => checkpoints.progress() } satisfies Checkpoints },
        { provide: FailedEvents, useValue: failedEvents },
        { provide: Outages, useValue: new Outages() },
        { provide: CommandGateway, useValue: commands },
        { provide: UnitOfWork, useValue: unitOfWork },
        { provide: Clock, useValue: new DateClock() },
      ],
    }).compile();
    const app = moduleRef.createNestApplication();
    await app.init();
    const running = new RunningSubscriptions(app, store, checkpoints, readCheckpoints);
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

  async behind(): Promise<string[]> {
    const progress = await this.checkpoints.progress();
    return this.subscriptions()
      .status()
      .map(({ name }) => name)
      .filter((name) => progress.isBehind(name));
  }

  async resetCheckpointOf(name: string): Promise<void> {
    await this.checkpoints.named(name).reset();
  }

  checkpointReads(): number {
    return this.readCheckpoints.reads();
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

type Schedule = (sources: { store: InMemoryEventStore; readCheckpoints: Checkpoints }) => PollSchedule;

interface Options {
  store?: InMemoryEventStore;
  consumers?: Consumer[];
  logger?: FakeLogger;
  checkpointFactory?: (name: string) => Checkpoint;
  failedEvents?: InMemoryFailedEvents;
  unitOfWork?: UnitOfWork;
  commands?: CommandGateway;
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
    const running = await RunningSubscriptions.pokedBy(pokes, { consumers: [FakeProjection, StorefrontProjection] });
    await running.append(thing());

    pokes.next(Poke.forType('Thing'));
    await running.settle();

    expect(await running.behind()).toEqual(['storefront']);
  });

  it('wakes every subscription on a poke that names no type', async () => {
    const pokes = new Subject<Poke>();
    const running = await RunningSubscriptions.pokedBy(pokes, { consumers: [FakeProjection, StorefrontProjection] });
    await running.append(thing());

    pokes.next(Poke.forEveryone());
    await running.settle();

    expect(await running.behind()).toEqual([]);
  });

  it('wakes only the subscriptions that handle an event appended to the in-memory store', async () => {
    const running = await RunningSubscriptions.pokedByTheStore({ consumers: [FakeProjection, StorefrontProjection] });

    await running.append(thing());

    expect(await running.behind()).toEqual(['storefront']);
  });

  it('on a tick, wakes only the subscriptions behind the head of the log', async () => {
    const running = await RunningSubscriptions.ticking({ consumers: [FakeProjection, StorefrontProjection] });
    await running.append(thing());

    await running.waitFor(60_000);

    expect(running.secondsSinceEachPolled()).toEqual({ 'fake-projection': 60, storefront: 0 });
  });

  it('on a quiet tick, reads the stored checkpoints once and wakes nobody', async () => {
    const running = await RunningSubscriptions.ticking({ consumers: [FakeProjection, StorefrontProjection] });

    await running.waitFor(60_000);

    expect(running.checkpointReads()).toBe(1);
    expect(running.secondsSinceEachPolled()).toEqual({ 'fake-projection': 60, storefront: 60 });
  });

  it('on a tick, resumes a projection whose checkpoint was reset with no event recorded since', async () => {
    const running = await RunningSubscriptions.ticking();
    await running.append(thing());
    await running.projection().reset();
    await running.resetCheckpointOf('fake-projection');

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

  it('lets a read in flight finish before it has shut down', async () => {
    const running = await RunningSubscriptions.pokedByTheStore({ backstop: 30_000 });
    const projection = running.projection();
    projection.handleLater();
    await running.append(thing());
    let shutDown = false;

    const shuttingDown = running.shutDown().then(() => (shutDown = true));
    await running.settle();
    const shutDownMidRead = shutDown;
    projection.finishHandling();
    await shuttingDown;

    expect(shutDownMidRead).toBe(false);
    expect(projection.handledPositions()).toEqual([1]);
  });

  it('shuts down after 25 seconds though a read is still in flight, naming the subscription still reading', async () => {
    const logger = new FakeLogger();
    const running = await RunningSubscriptions.pokedByTheStore({ backstop: 30_000, logger });
    running.projection().handleLater();
    await running.append(thing());
    let shutDown = false;

    void running.shutDown().then(() => (shutDown = true));
    await running.waitFor(24_000);
    const shutDownBeforeTheLimit = shutDown;
    await running.waitFor(1_000);

    expect(shutDownBeforeTheLimit).toBe(false);
    expect(shutDown).toBe(true);
    expect(logger.logs()).toContainEqual(expect.stringContaining('fake-projection'));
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

  it("sends a processor's commands inside a transaction of the application's unit of work", async () => {
    const unitOfWork = new InMemoryUnitOfWork();
    const transactionOpenForEachCommand: boolean[] = [];
    const commands: CommandGateway = {
      execute: () => Promise.resolve(void transactionOpenForEachCommand.push(unitOfWork.isOpen())) as Promise<never>,
    };
    const running = await RunningSubscriptions.pokedByTheStore({ consumers: [NotesThings], unitOfWork, commands });

    await running.append(thing());

    expect(transactionOpenForEachCommand).toEqual([true]);
  });

  it("sets a processor's failing event aside after seven tries, about a minute, and handles the next vendor's", async () => {
    const failedEvents = new InMemoryFailedEvents();
    const running = await RunningSubscriptions.pokedByTheStore({ consumers: [SideEffectProcessor], failedEvents });
    const processor = running.consumer(SideEffectProcessor);
    processor.failOn('marie');
    await running.store.append('marie', [thing()], 0);
    await running.store.append('paul', [thing()], 0);

    await running.waitFor(A_MINUTE_OF_TRIES);

    expect(failedEvents.positions()).toEqual([1]);
    expect(processor.handledStreams()).toEqual(['paul']);
  });

  it("never sets a projection's failing event aside: its view waits for the fix", async () => {
    const failedEvents = new InMemoryFailedEvents();
    const running = await RunningSubscriptions.pokedByTheStore({ failedEvents });
    running.projection().failOn('marie');
    await running.store.append('marie', [thing()], 0);
    await running.store.append('paul', [thing()], 0);

    await running.waitFor(A_MINUTE_OF_TRIES);

    expect(failedEvents.positions()).toEqual([]);
    expect(running.projection().handledPositions()).toEqual([]);
  });

  it('drains the whole backlog in a single poll, not just one batch', async () => {
    const running = await RunningSubscriptions.unpolled({ store: storeOf(250) });

    await running.subscriptions().drain();

    expect(running.projection().handled()).toHaveLength(250);
  });

  it('yields to a concurrent writer rather than failing a drain', async () => {
    const running = await RunningSubscriptions.unpolled({ store: storeOf(1), checkpointFactory: (name) => new StubCheckpoint(name) });

    await expect(running.subscriptions().drain()).resolves.toBeUndefined();
  });

  it('yields to a concurrent writer rather than failing a rebuild', async () => {
    const running = await RunningSubscriptions.unpolled({ store: storeOf(1), checkpointFactory: (name) => new StubCheckpoint(name) });

    await expect(running.subscriptions().rebuild('fake-projection')).resolves.toBeUndefined();
  });

  it('rebuilds a projection: clears its read model and replays from zero', async () => {
    const store = storeOf(3);
    const running = await RunningSubscriptions.unpolled({ store });
    await running.subscriptions().drain();
    const stale = await store.at(1);
    await running.projection().handle(stale);
    expect(running.projection().handled()).toHaveLength(4);

    await running.subscriptions().rebuild('fake-projection');

    expect(running.projection().handledPositions()).toEqual([1, 2, 3]);
  });

  it('refuses to replay a processor — re-running commands would duplicate side effects', async () => {
    const running = await RunningSubscriptions.unpolled({ store: storeOf(1), consumers: [SideEffectProcessor] });
    await running.subscriptions().drain();

    await expect(running.subscriptions().rebuild('side-effect')).rejects.toThrow(ProcessorNotReplayableError);
    expect(running.consumer(SideEffectProcessor).handled()).toHaveLength(1);
  });

  it('rejects a rebuild of an unknown subscription', async () => {
    const running = await RunningSubscriptions.unpolled();

    await expect(running.subscriptions().rebuild('nope')).rejects.toThrow(UnknownSubscriptionError);
  });

  it('asks Checkpoints for the checkpoint of each subscription, by its name', async () => {
    const names: string[] = [];

    await RunningSubscriptions.unpolled({
      consumers: [StorefrontProjection, FakeProjection],
      checkpointFactory: (name) => {
        names.push(name);
        return new InMemoryCheckpoint(name);
      },
    });

    expect([...names].sort()).toEqual(['fake-projection', 'storefront']);
  });
});
