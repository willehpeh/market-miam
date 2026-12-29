import {
  Context,
  defaultTextMapGetter,
  defaultTextMapSetter,
  isSpanContextValid,
  Link,
  ROOT_CONTEXT,
  Span,
  trace,
} from '@opentelemetry/api';
import { W3CTraceContextPropagator } from '@opentelemetry/core';
import { StoredEvent } from '../event-store/stored-event';

type Metadata = Record<string, unknown> | undefined;

const propagator = new W3CTraceContextPropagator();

export class Traceparent {
  static of(span: Span): Traceparent {
    return new Traceparent(trace.setSpan(ROOT_CONTEXT, span));
  }

  static carriedBy(event: StoredEvent): Traceparent {
    return new Traceparent(propagator.extract(ROOT_CONTEXT, event.metadata ?? {}, defaultTextMapGetter));
  }

  private constructor(private readonly context: Context) {}

  stampedOn(metadata: Metadata): Metadata {
    const carrier: { traceparent?: string } = {};
    propagator.inject(this.context, carrier, defaultTextMapSetter);
    const { traceparent } = carrier;
    return traceparent ? { ...metadata, traceparent } : metadata;
  }

  links(): Link[] {
    const producer = trace.getSpanContext(this.context);
    return producer && isSpanContextValid(producer) ? [{ context: producer }] : [];
  }
}
