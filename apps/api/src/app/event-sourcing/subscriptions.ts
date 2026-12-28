import { Inject, Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown, Optional } from '@nestjs/common';
import { DiscoveryService } from '@nestjs/core';
import { concatMap, defer, filter, from, mergeMap, retry, Subject, takeUntil, throttle, timer } from 'rxjs';
import { Exception, SpanStatusCode, trace } from '@opentelemetry/api';
import {
  Checkpoint,
  CheckpointConflictError,
  CheckpointKind,
  CommandGateway,
  checkpointMetadata,
  Events,
  FailedEvents,
  InMemoryCheckpoint,
  Lineage,
  Outages,
  Processor,
  ProcessorSubscription,
  Projection,
  ProjectionSubscription,
  StoredEvent,
  Subscriber,
  Subscription,
  Tries,
  UnitOfWork
} from '@market-miam/event-sourcing';
import { Clock } from '@market-miam/common';
import { DuplicateCheckpointError } from './duplicate-checkpoint.error';
import { PollSchedule } from './poll-schedule';
import { ProcessorNotReplayableError } from './processor-not-replayable.error';
import { RetryBackoff } from './retry-backoff';
import { spanMetadata } from './tracing/span-metadata';
import { UnknownSubscriptionError } from './unknown-subscription.error';

// The durability seam. Default builds in-memory checkpoints; provide a factory that
// returns PostgresCheckpoint to make checkpoints survive restart. The runner depends
// only on this factory, never on a Pool.
export const CHECKPOINT_FACTORY = Symbol('CHECKPOINT_FACTORY');
export type CheckpointFactory = (name: string) => Checkpoint;

const TRIES_BEFORE_SETTING_ASIDE = 7;

interface Consumer {
  readonly name: string;
  readonly kind: CheckpointKind;
  readonly subscriber: Subscriber;
  readonly subscription: Subscription;
}

export interface SubscriptionStatus {
  name: string;
  kind: CheckpointKind;
  consecutiveFailures: number;
  secondsSinceLastPoll: number;
}

@Injectable()
export class Subscriptions implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly stopped = new Subject<void>();
  private readonly backoff = new RetryBackoff();
  private consumers: Consumer[] = [];
  private readonly projections = new Map<string, ProjectionSubscription>();
  private readonly processors = new Map<string, ProcessorSubscription>();
  // Consecutive real failures per consumer, kept by the background poller — what the
  // health route reads. Conflicts never count; a successful poll clears the entry.
  private readonly failures = new Map<string, number>();
  // When each consumer last finished a polling cycle. The failure count alone cannot tell
  // "never failed" from "never ran": a poll that hangs rather than rejects leaves retry()
  // unengaged and the count at zero forever, while every later poke waits behind it
  // (ADR 0050). Elapsed time is the only signal that separates the two, so the health
  // route reads liveness from here and severity from the count above.
  private readonly lastPolled = new Map<string, number>();

  constructor(
    private readonly discovery: DiscoveryService,
    private readonly events: Events,
    private readonly lineage: Lineage,
    // Required, not optional: every profile must state its wake policy. A module
    // that forgets fails at boot instead of silently never polling.
    private readonly schedule: PollSchedule,
    private readonly failedEvents: FailedEvents,
    private readonly outages: Outages,
    private readonly clock: Clock,
    private readonly commands: CommandGateway,
    @Optional() @Inject(CHECKPOINT_FACTORY) private readonly checkpointFor: CheckpointFactory = (name) => new InMemoryCheckpoint(name),
    @Optional() @Inject(UnitOfWork) private readonly unitOfWork: UnitOfWork = UnitOfWork.none(),
    @Optional() private readonly logger: Logger = new Logger(Subscriptions.name),
  ) {}

  onApplicationBootstrap(): void {
    this.consumers = this.buildConsumers();
    // Boot is the baseline, not the epoch: a consumer that has yet to finish its first
    // cycle is starting up, not silent, and would otherwise read as maximally stale on
    // the first request after a deploy.
    this.consumers.forEach((consumer) => this.polled(consumer.name));
    this.startPolling();
  }

  onApplicationShutdown(): void {
    this.stopped.next();
    this.stopped.complete();
  }

  status(): SubscriptionStatus[] {
    const now = Date.now();
    return this.consumers.map(({ name, kind }) => ({
      name,
      kind,
      consecutiveFailures: this.failures.get(name) ?? 0,
      secondsSinceLastPoll: Math.round((now - (this.lastPolled.get(name) ?? now)) / 1000),
    }));
  }

  // A finished cycle, however it finished. A poll that yielded to a concurrent writer
  // still ran to completion, so it counts as liveness — conflicts must no more page by
  // silence than they do by the failure count.
  private polled(name: string): void {
    this.lastPolled.set(name, Date.now());
  }

  async drain(): Promise<void> {
    // ponytail: N rounds where N = subscription count, so a processor's events
    // reach downstream projections within one drain. The bound is a proxy for
    // max cascade depth (today: 1). If cascades ever chain deeper than the
    // subscription count, loop until a round produces no new events instead.
    for (let i = 0; i < this.consumers.length; i++) {
      await Promise.all(this.consumers.map((consumer) => this.pollDirectly(consumer)));
    }
  }

  // Rebuild a projection from zero: clear its read model and reset its checkpoint
  // atomically, then replay. Refused for processors — replaying a processor
  // re-dispatches its commands, re-running side effects (not replay-safe).
  // Leaves the background poller running deliberately: the reset fences out any
  // poll in flight — its next checkpoint advance expects a pre-reset position,
  // conflicts, and rolls its whole per-event transaction back (ADR 0036) — so a
  // stale batch can neither land effects nor move the checkpoint past unreplayed
  // events. Concurrent polls after the reset just contend per event via the same
  // CAS; each event's effects commit exactly once.
  async rebuild(name: string): Promise<void> {
    const projection = this.projections.get(name);
    if (!projection) {
      throw this.processors.has(name) ? new ProcessorNotReplayableError(name) : new UnknownSubscriptionError(name);
    }
    await projection.reset();
    await this.pollDirectly({ name, subscription: projection });
  }

  async handleAgain(name: string, event: StoredEvent): Promise<void> {
    const processor = this.processors.get(name);
    if (!processor) {
      throw new UnknownSubscriptionError(name);
    }
    await processor.handleAgain(event);
  }

  private buildConsumers(): Consumer[] {
    return this.checkpointed().map(({ subscriber, name, kind }): Consumer => {
      if (this.projections.has(name) || this.processors.has(name)) {
        throw new DuplicateCheckpointError(name);
      }
      // Sound: each @Checkpointed* decorator stamps its own kind, and its signature
      // only accepts classes implementing that kind's interface.
      const subscription = kind === 'projection' ? this.projection(name, subscriber as Projection) : this.processor(name, subscriber as Processor);
      return { name, kind, subscriber, subscription };
    });
  }

  private projection(name: string, projection: Projection): ProjectionSubscription {
    const subscription = new ProjectionSubscription(this.events, projection, this.checkpointFor(name), {
      unitOfWork: this.unitOfWork,
      name,
      spanMetadata,
    });
    this.projections.set(name, subscription);
    return subscription;
  }

  private processor(name: string, processor: Processor): ProcessorSubscription {
    const subscription = new ProcessorSubscription(this.events, processor, this.checkpointFor(name), {
      commands: this.commands,
      lineage: this.lineage,
      unitOfWork: this.unitOfWork,
      name,
      spanMetadata,
      tries: this.triesOf(name),
      failedEvents: this.failedEvents,
    });
    this.processors.set(name, subscription);
    return subscription;
  }

  private triesOf(processor: string): Tries {
    return Tries.upTo(TRIES_BEFORE_SETTING_ASIDE, { processor, outages: this.outages, clock: this.clock });
  }

  private checkpointed(): { subscriber: Subscriber; name: string; kind: CheckpointKind }[] {
    return this.discovery.getProviders().flatMap((wrapper) => {
      const instance: unknown = wrapper.instance;
      if (typeof instance !== 'object' || instance === null) {
        return [];
      }
      const metadata = checkpointMetadata(instance.constructor);
      if (!metadata) {
        return [];
      }
      // Sound: only the @Checkpointed* decorators stamp metadata, and their
      // signatures only accept Projection and Processor classes.
      return [{ subscriber: instance as Subscriber, ...metadata }];
    });
  }

  private startPolling(): void {
    from(this.consumers)
      .pipe(
        mergeMap(this.wakeSubscription()),
        takeUntil(this.stopped),
      )
      .subscribe();
  }

  private wakeSubscription() {
    return (consumer: Consumer) => defer(() => {
      const pollEnded = new Subject<void>();
      return this.schedule.pokes().pipe(
        filter((poke) => poke.wakes(consumer.name, consumer.subscriber)),
        throttle(() => pollEnded, { leading: true, trailing: true }),
        concatMap(() =>
          consumer.subscription
            .poll()
            .then(() => {
              this.polled(consumer.name);
              this.failures.delete(consumer.name);
            })
            .finally(() => pollEnded.next()),
        ),
      );
    }).pipe(
      // ponytail: exponential backoff, capped, reset once a poll succeeds. Infinite
      // retries are deliberate — an outage should recover, not kill the consumer. A
      // processor's event that fails for any other reason is set aside on its last try,
      // inside poll(), so this retry then finds the poll succeeding.
      // A checkpoint conflict is not a failure: it means a concurrent writer — a
      // rebuild's reset, or another instance during a deploy overlap — owns the
      // position this poll expected. The retry re-reads and continues from wherever
      // the checkpoint actually is, so it logs quietly, not as an error.
      retry({
        resetOnSuccess: true,
        delay: (error, retryCount) => {
          if (error instanceof CheckpointConflictError) {
            this.logger.log(`Subscription poll yielded to a concurrent writer: ${error.message}`);
            this.polled(consumer.name);
          } else {
            this.logger.error('Subscription poll failed', error);
            this.pollFailed(consumer, retryCount, error);
          }
          return timer(this.backoff.after(retryCount));
        },
      }),
    );
  }

  // The background poller treats a checkpoint conflict as a retry signal; a poll asked
  // for directly — drain(), rebuild() — treats it as done. It means a concurrent poll
  // owns the position and is draining the same backlog: whichever poll wins each event's
  // CAS carries the drain to the end, and the loser has nothing left to do (ADR 0036).
  private pollDirectly(consumer: Pick<Consumer, 'name' | 'subscription'>): Promise<void> {
    return consumer.subscription
      .poll()
      .catch((error: unknown) => {
        if (!(error instanceof CheckpointConflictError)) {
          throw error;
        }
      })
      .then(() => this.polled(consumer.name));
  }

  // The retry callback is the only seam that knows recovery depth (resetOnSuccess, so
  // retryCount is consecutive-failure depth). It feeds both alert transports: the wide
  // error span Honeycomb can query — and trigger on, should a slot free up — and the
  // in-memory count the health route serves to whatever pages instead.
  private pollFailed(consumer: Consumer, retryCount: number, error: unknown): void {
    this.failures.set(consumer.name, retryCount);
    const span = trace.getTracer('subscriptions').startSpan('subscription poll failed', {
      attributes: {
        'subscription.name': consumer.name,
        'subscription.kind': consumer.kind,
        'subscription.retry_count': retryCount,
        'exception.slug': 'subscription-poll-failed',
      },
    });
    span.recordException(error as Exception);
    span.setStatus({ code: SpanStatusCode.ERROR });
    span.end();
  }
}
