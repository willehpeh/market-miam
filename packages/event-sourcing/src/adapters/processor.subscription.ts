import { Checkpoint } from '../ports/checkpoint';
import { Events } from '../ports/events';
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
  unitOfWork?: UnitOfWork;
  name?: string;
  spanMetadata?: SpanMetadata;
}

export class ProcessorSubscription implements Subscription {
  private readonly cursor: EventStoreCursor;
  private readonly tries: Tries;
  private readonly unitOfWork: UnitOfWork;
  private readonly tracing: SubscriptionTracing;

  constructor(
    events: Events,
    private readonly processor: Processor,
    checkpoint: Checkpoint,
    { tries, unitOfWork = UnitOfWork.none(), name = 'subscription', spanMetadata = SpanMetadata.none() }: Options,
  ) {
    this.cursor = new EventStoreCursor(events, checkpoint);
    this.tries = tries;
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

  // handle + checkpoint commit atomically: a throw rolls both back, so a failing event
  // never advances the checkpoint and is tried again, until its tries are spent. Setting
  // it aside commits with its own advance, or the event would be neither listed nor tried.
  private async handleOrSetAside(event: StoredEvent, advance: AdvanceCheckpoint): Promise<void> {
    try {
      await this.unitOfWork.transaction(async () => {
        await this.tries.attempt(event, () => this.tracing.handling(event, () => this.processor.handle(event)));
        await advance();
      });
    } catch (error) {
      if (!this.tries.areSpentOn(event)) {
        throw error;
      }
      await this.unitOfWork.transaction(async () => {
        await this.tries.setAside(event);
        await advance();
      });
    }
  }
}
