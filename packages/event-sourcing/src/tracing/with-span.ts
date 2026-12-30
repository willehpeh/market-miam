import { Span, SpanOptions, SpanStatusCode, Tracer } from '@opentelemetry/api';

// The one span failure protocol: start the span, run the work; on a throw mark the
// span (a stable exception.slug for alerting, the recorded exception, ERROR status)
// and rethrow; always end the span. Call sites own the span's name, options
// and their attributes — passed in, not owned here — but they cannot skip the
// choreography: traced() is the only way to open a work-wrapping span (a lint rule
// restricts raw startActiveSpan to this file), because a forgotten protocol is
// silent — the span never ends, never exports, and errors pass through unrecorded.
// Marker spans (startSpan + immediate end, no work to fail) stay outside this door.

type TracedWork<R> = (span: Span) => Promise<R>;

export function traced<R>(tracer: Tracer, name: string, slug: string, work: TracedWork<R>, options: SpanOptions = {}): Promise<R> {
  return tracer.startActiveSpan(name, options, (span) => withSpan(span, slug, () => work(span)));
}

async function withSpan<R>(span: Span, slug: string, work: () => Promise<R>): Promise<R> {
  try {
    return await work();
  } catch (error) {
    span.setAttribute('exception.slug', slug);
    span.recordException(error as Error);
    span.setStatus({ code: SpanStatusCode.ERROR });
    throw error;
  } finally {
    span.end();
  }
}
