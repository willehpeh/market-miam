import { Span, trace } from '@opentelemetry/api';
import { DomainEvent } from './domain-event';
import { EventPage } from './event-page';
import { Events } from './events';
import { EventStore } from './event-store';
import { CurrentLineage } from '../lineage/current-lineage';
import { StoredEvent } from './stored-event';
import { SpanMetadata } from '../tracing/span-metadata';
import { Traceparent } from '../tracing/traceparent';
import { traced } from '../tracing/with-span';

const tracer = trace.getTracer('event-store');

export class ApplicationEventStore implements EventStore, Events {
  constructor(
    private readonly store: EventStore & Events,
    private readonly lineage: CurrentLineage,
    private readonly spanMetadata: SpanMetadata = SpanMetadata.none(),
  ) {}

  append(
    streamId: string,
    events: DomainEvent[],
    expectedStreamPosition: number,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    return traced(tracer, 'event-store append', 'event-store-append-failed', (span) => {
      span.setAttributes(this.attributesForAppend(events, streamId, metadata));

      return this.store.append(streamId, events, expectedStreamPosition, this.mergedMetadata(span, metadata));
    });
  }

  private attributesForAppend(events: DomainEvent[], streamId: string, metadata?: Record<string, unknown>) {
    return {
      'event.type': events[0]?.type,
      'event.count': events.length,
      stream_id: streamId,
      ...this.spanMetadata.attributesFrom(metadata),
    };
  }

  private mergedMetadata(span: Span, metadata: Record<string, unknown> | undefined) {
    return Traceparent.of(span).stampedOn(this.lineage.current().stampedOn(metadata));
  }

  load(streamId: string): Promise<StoredEvent[]> {
    return traced(tracer, 'event-store load', 'event-store-load-failed', async (span) => {
      const events = await this.store.load(streamId);
      span.setAttributes(this.attributesForLoad(streamId, events));
      return events;
    });
  }

  private attributesForLoad(streamId: string, events: StoredEvent[]) {
    return {
      stream_id: streamId,
      'event.count': events.length
    };
  }

  loadFrom(globalPosition: number, limit: number): Promise<StoredEvent[]> {
    return this.store.loadFrom(globalPosition, limit);
  }

  at(position: number): Promise<StoredEvent> {
    return this.store.at(position);
  }

  page(eventTypes: string[], after: number, limit: number): Promise<EventPage> {
    return this.store.page(eventTypes, after, limit);
  }

  head(): Promise<number> {
    return this.store.head();
  }
}
