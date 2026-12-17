import { isSpanContextValid, Link, Span, SpanContext } from '@opentelemetry/api';
import { EventMetadata } from '../domain/event-metadata';
import { StoredEvent } from '../domain/stored-event';

type Metadata = Record<string, unknown> | undefined;

export interface Traceparent {
  stampedOn(metadata: Metadata): Metadata;
  links(): Link[];
}

class ValidTraceparent implements Traceparent {
  constructor(private readonly context: SpanContext) {}

  stampedOn(metadata: Metadata): Metadata {
    const { traceId, spanId, traceFlags } = this.context;
    return { ...metadata, traceparent: `00-${traceId}-${spanId}-${traceFlags.toString(16).padStart(2, '0')}` };
  }

  links(): Link[] {
    return [{ context: this.context }];
  }
}

class NoTraceparent implements Traceparent {
  stampedOn(metadata: Metadata): Metadata {
    return metadata;
  }

  links(): Link[] {
    return [];
  }
}

const NO_TRACEPARENT = new NoTraceparent();

export const Traceparent = {
  of(span: Span): Traceparent {
    return Traceparent.around(span.spanContext());
  },

  carriedBy(event: StoredEvent): Traceparent {
    const match = /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/.exec(EventMetadata.of(event).text('traceparent') ?? '');
    if (!match) {
      return NO_TRACEPARENT;
    }
    const [, traceId, spanId, flags] = match;
    return Traceparent.around({ traceId, spanId, traceFlags: parseInt(flags, 16), isRemote: true });
  },

  around(context: SpanContext): Traceparent {
    return isSpanContextValid(context) ? new ValidTraceparent(context) : NO_TRACEPARENT;
  },
};
