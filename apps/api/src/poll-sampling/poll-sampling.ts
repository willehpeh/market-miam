import { SpanKind } from '@opentelemetry/api';
import { ReadableSpan, Span, SpanProcessor } from '@opentelemetry/sdk-trace';
import { Poll } from './poll';
import { TracedRequest } from './traced-request';

export class PollSampling implements SpanProcessor {
  private readonly inFlight = new Map<string, TracedRequest>();

  constructor(
    private readonly polls: Poll[],
    private readonly next: SpanProcessor,
  ) {}

  onStart(span: Span): void {
    const traceId = span.spanContext().traceId;
    if (span.kind === SpanKind.SERVER) {
      this.inFlight.set(traceId, new TracedRequest(this.polls));
    }
    this.inFlight.get(traceId)?.starts(span);
  }

  onEnd(span: ReadableSpan): void {
    const traceId = span.spanContext().traceId;
    const request = this.inFlight.get(traceId);
    if (!request) {
      this.next.onEnd(span);
      return;
    }
    request.ends(span).forEach((kept) => this.next.onEnd(kept));
    if (request.isOver()) {
      this.inFlight.delete(traceId);
    }
  }

  forceFlush(): Promise<void> {
    return this.next.forceFlush();
  }

  shutdown(): Promise<void> {
    [...this.inFlight.values()].flatMap((request) => request.heldUnanswered()).forEach((held) => this.next.onEnd(held));
    return this.next.shutdown();
  }
}
