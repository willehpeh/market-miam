import { context, Span, trace } from '@opentelemetry/api';
import { suppressTracing, unsuppressTracing } from '@opentelemetry/core';
import { Checkpoint } from '../ports/checkpoint';
import { EventHandler } from '../ports/event-handler';
import { Events } from '../ports/events';
import { StoredEvent } from '../domain/stored-event';
import { LineageIds } from '../domain/lineage-ids';
import { Tries } from '../domain/tries';
import { Subscription } from '../ports/subscription';
import { UnitOfWork } from '../ports/unit-of-work';
import { SpanMetadata } from './span-metadata';
import { Traceparent } from './traceparent';
import { traced } from './with-span';

const subscriptionTracer = trace.getTracer('subscription');
const handlerTracer = trace.getTracer('event-handler');

const BATCH_SIZE = 100;

export class PollingSubscription implements Subscription {
  private readonly unitOfWork: UnitOfWork;
  private readonly name: string;
  private readonly spanMetadata: SpanMetadata;
  private readonly tries: Tries;

  constructor(
    private readonly events: Events,
    private readonly handler: EventHandler,
    private readonly checkpoint: Checkpoint,
    {
      unitOfWork = UnitOfWork.none(),
      name = 'subscription',
      spanMetadata = SpanMetadata.none(),
      tries = Tries.unlimited(),
    }: { unitOfWork?: UnitOfWork; name?: string; spanMetadata?: SpanMetadata; tries?: Tries } = {},
  ) {
    this.unitOfWork = unitOfWork;
    this.name = name;
    this.spanMetadata = spanMetadata;
    this.tries = tries;
  }

  // One span per polling cycle, and only one: an idle poll is two "is there anything
  // new?" queries whose auto-instrumented spans (pg, dns, tcp) outnumbered every other
  // span in production ~1000:1, each its own root trace because the poller runs outside
  // any request context. Suppression is context-wide; handleTraced lifts it again the
  // moment a real event is found — the detail is only dropped when nothing happened.
  poll(): Promise<void> {
    return traced(subscriptionTracer, 'subscription poll', 'subscription-poll-failed', { root: true }, (span) => {
      span.setAttribute('subscription.name', this.name);
      return context.with(suppressTracing(context.active()), async () => {
        // Before the poll, not after: drain() empties the backlog before it
        // returns, so reading afterwards would always gauge zero and measure
        // nothing.
        await this.gauge(span);
        return this.drain();
      });
    });
  }

  private async drain(): Promise<void> {
    let batch: StoredEvent[];
    do {
      let checkpointed = await this.checkpoint.read();
      let read = checkpointed;
      batch = await this.events.loadFrom(checkpointed, BATCH_SIZE);
      for (const event of batch) {
        if (this.handler.eventTypes().includes(event.type)) {
          await this.pass(checkpointed, read);
          await this.handleOrSetAside(event, read);
          checkpointed = event.globalPosition;
        }
        read = event.globalPosition;
      }
      await this.pass(checkpointed, read);
    } while (batch.length === BATCH_SIZE);
  }

  // handle + checkpoint commit atomically: a throw rolls both back, so a failing event
  // never advances the checkpoint and is tried again, until its tries are spent. Setting
  // it aside commits with its own advance, or the event would be neither listed nor tried.
  // The advance is compare-and-set from the position this loop last saw
  // (ADR 0036): if a concurrent writer — another instance, or a rebuild's
  // reset — moved the checkpoint since, the conflict aborts the transaction,
  // this batch's remaining (possibly stale) events never land, and the retry
  // re-reads the checkpoint wherever it actually is.
  private async handleOrSetAside(event: StoredEvent, read: number): Promise<void> {
    try {
      await this.unitOfWork.transaction(async () => {
        await this.tries.attempt(event, () => this.handleTraced(event));
        await this.checkpoint.advance(read, event.globalPosition);
      });
    } catch (error) {
      if (!this.tries.areSpentOn(event)) {
        throw error;
      }
      await this.unitOfWork.transaction(async () => {
        await this.tries.setAside(event);
        await this.checkpoint.advance(read, event.globalPosition);
      });
    }
  }

  private async pass(checkpointed: number, read: number): Promise<void> {
    if (read > checkpointed) {
      await this.checkpoint.advance(checkpointed, read);
    }
  }

  // Real work is the exception to the poll-cycle suppression: lift it here, or
  // handling an event would be as invisible as finding nothing to handle. The span
  // is a new root linked (not parented) to the producer — the async consumer is
  // deliberately its own trace.
  private handleTraced(event: StoredEvent): Promise<void> {
    return traced(
      handlerTracer,
      'event-handler handle',
      'event-handler-failed',
      { root: true, links: Traceparent.carriedBy(event).links() },
      unsuppressTracing(context.active()),
      async (span) => {
        span.setAttributes({
          'event.type': event.type,
          'processing.lag_ms': Date.now() - event.timestamp,
          ...this.spanMetadata.attributesFrom(event.metadata),
          // The same names the dispatch spans carry, so one correlation-id
          // query follows a request across the commit boundary.
          ...LineageIds.spanAttributesCarriedBy(event),
        });
        return this.handler.handle(event);
      },
    );
  }

  private async gauge(span: Span): Promise<void> {
    try {
      // Checkpoint before head: both only advance, so reading the consumer's
      // position first cannot make it look ahead of a log read later.
      const position = await this.checkpoint.read();
      span.setAttribute('subscription.lag', (await this.events.head()) - position);
    } catch {
      // A measurement that takes down the thing it measures is worse than no
      // measurement — losing the gauge for a cycle is the cheaper failure.
      span.setAttribute('subscription.lag_unavailable', true);
    }
  }
}

