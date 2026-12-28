import { Checkpoint } from '../ports/checkpoint';
import { Events } from '../ports/events';
import { FailedEvents } from '../ports/failed-events';
import { Processor } from '../domain/processor';
import { StoredEvent } from '../domain/stored-event';
import { Tries } from '../domain/tries';
import { Subscription } from '../ports/subscription';
import { UnitOfWork } from '../ports/unit-of-work';
import { AdvanceCheckpoint, EventStoreCursor } from './event-store-cursor';
import { SpanMetadata } from './span-metadata';
import { SubscriptionTracing } from './subscription-tracing';

interface Options {
  tries: Tries;
  failedEvents: FailedEvents;
  unitOfWork?: UnitOfWork;
  name?: string;
  spanMetadata?: SpanMetadata;
}

export class ProcessorSubscription implements Subscription {
  private readonly cursor: EventStoreCursor;
  private readonly tries: Tries;
  private readonly failedEvents: FailedEvents;
  private readonly unitOfWork: UnitOfWork;
  private readonly tracing: SubscriptionTracing;

  constructor(
    events: Events,
    private readonly processor: Processor,
    checkpoint: Checkpoint,
    { tries, failedEvents, unitOfWork = UnitOfWork.none(), name = 'subscription', spanMetadata = SpanMetadata.none() }: Options,
  ) {
    this.cursor = new EventStoreCursor(events, checkpoint);
    this.tries = tries;
    this.failedEvents = failedEvents;
    this.unitOfWork = unitOfWork;
    this.tracing = new SubscriptionTracing(name, spanMetadata);
  }

  poll(): Promise<void> {
    return this.tracing.poll(this.cursor, () =>
      this.cursor.deliverEach(this.processor.eventTypes(), (event, advance) => this.handleOrSetAside(event, advance)),
    );
  }

  async handleAgain(event: StoredEvent): Promise<void> {
    await this.processor.handle(event);
  }

  private async handleOrSetAside(event: StoredEvent, advance: AdvanceCheckpoint): Promise<void> {
    try {
      await this.tracing.handling(event, () => this.processor.handle(event));
    } catch (failure) {
      const spent = this.tries.spentBy(event, failure);
      if (!spent) {
        throw failure;
      }
      return this.unitOfWork.transaction(async () => {
        await this.failedEvents.add(spent);
        await advance();
      });
    }
    await this.unitOfWork.transaction(() => advance());
  }
}
