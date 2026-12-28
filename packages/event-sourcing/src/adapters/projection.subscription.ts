import { Checkpoint } from '../ports/checkpoint';
import { Events } from '../ports/events';
import { Projection } from '../domain/projection';
import { Subscription } from '../ports/subscription';
import { UnitOfWork } from '../ports/unit-of-work';
import { EventStoreCursor } from './event-store-cursor';
import { SpanMetadata } from './span-metadata';
import { SubscriptionTracing } from './subscription-tracing';

interface Options {
  unitOfWork?: UnitOfWork;
  name?: string;
  spanMetadata?: SpanMetadata;
}

export class ProjectionSubscription implements Subscription {
  private readonly cursor: EventStoreCursor;
  private readonly unitOfWork: UnitOfWork;
  private readonly tracing: SubscriptionTracing;

  constructor(
    events: Events,
    private readonly projection: Projection,
    checkpoint: Checkpoint,
    { unitOfWork = UnitOfWork.none(), name = 'subscription', spanMetadata = SpanMetadata.none() }: Options = {},
  ) {
    this.cursor = new EventStoreCursor(events, checkpoint);
    this.unitOfWork = unitOfWork;
    this.tracing = new SubscriptionTracing(name, spanMetadata);
  }

  reset(): Promise<void> {
    return this.unitOfWork.transaction(async () => {
      await this.projection.reset();
      await this.cursor.rewind();
    });
  }

  // handle + checkpoint commit atomically: a throw rolls both back, so a failing event
  // never advances the checkpoint and is tried again until a fix is deployed.
  poll(): Promise<void> {
    return this.tracing.poll(this.cursor, () =>
      this.cursor.deliverEach(this.projection.eventTypes(), (event, advance) =>
        this.unitOfWork.transaction(async () => {
          await this.tracing.handling(event, () => this.projection.handle(event));
          await advance();
        }),
      ),
    );
  }
}
