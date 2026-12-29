import { context, Span, trace } from '@opentelemetry/api';
import { suppressTracing, unsuppressTracing } from '@opentelemetry/core';
import { LineageIds } from '../lineage/lineage-ids';
import { StoredEvent } from '../event-store/stored-event';
import { EventStoreCursor } from './event-store-cursor';
import { SpanMetadata } from '../tracing/span-metadata';
import { Traceparent } from '../tracing/traceparent';
import { traced } from '../tracing/with-span';

const subscriptionTracer = trace.getTracer('subscription');
const handlerTracer = trace.getTracer('event-handler');

export class SubscriptionTracing {
  constructor(
    private readonly name: string,
    private readonly spanMetadata: SpanMetadata,
  ) {}

  // One span per polling cycle, and only one: an idle poll is two "is there anything
  // new?" queries whose auto-instrumented spans (pg, dns, tcp) outnumbered every other
  // span in production ~1000:1, each its own root trace because the poller runs outside
  // any request context. Suppression is context-wide; handling lifts it again the
  // moment a real event is found — the detail is only dropped when nothing happened.
  poll(cursor: EventStoreCursor, deliveries: () => Promise<void>): Promise<void> {
    return traced(
      subscriptionTracer,
      'subscription poll',
      'subscription-poll-failed',
      (span) => {
        span.setAttribute('subscription.name', this.name);
        return context.with(suppressTracing(context.active()), async () => {
          // Before the poll, not after: the deliveries empty the backlog before they
          // return, so reading afterwards would always gauge zero and measure
          // nothing.
          await this.gauge(span, cursor);
          return deliveries();
        });
      },
      { root: true },
    );
  }

  // Real work is the exception to the poll-cycle suppression: lift it here, or
  // handling an event would be as invisible as finding nothing to handle. The span
  // is a new root linked (not parented) to the producer — the async consumer is
  // deliberately its own trace.
  handling<T>(event: StoredEvent, handle: () => T | Promise<T>): Promise<T> {
    return context.with(unsuppressTracing(context.active()), () =>
      traced(
        handlerTracer,
        'event-handler handle',
        'event-handler-failed',
        async (span) => {
          span.setAttributes({
            'subscription.name': this.name,
            'event.type': event.type,
            'processing.lag_ms': Date.now() - event.timestamp,
            ...this.spanMetadata.attributesFrom(event.metadata),
            // The same names the dispatch spans carry, so one correlation-id
            // query follows a request across the commit boundary.
            ...LineageIds.spanAttributesCarriedBy(event),
          });
          return handle();
        },
        { root: true, links: Traceparent.carriedBy(event).links() },
      ),
    );
  }

  private async gauge(span: Span, cursor: EventStoreCursor): Promise<void> {
    try {
      span.setAttribute('subscription.lag', await cursor.lag());
    } catch {
      // A measurement that takes down the thing it measures is worse than no
      // measurement — losing the gauge for a cycle is the cheaper failure.
      span.setAttribute('subscription.lag_unavailable', true);
    }
  }
}
