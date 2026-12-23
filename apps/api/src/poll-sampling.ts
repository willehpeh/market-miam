import { SpanKind } from '@opentelemetry/api';
import { ReadableSpan, SpanProcessor } from '@opentelemetry/sdk-trace';

export class Poll {
  constructor(
    private readonly route: string,
    private readonly oneIn: number,
  ) {}

  isServedIn(request: ReadableSpan[]): boolean {
    return request.some((span) => span.attributes['http.route'] === this.route);
  }
}

export class PollSampling implements SpanProcessor {
  private readonly held = new Map<string, ReadableSpan[]>();

  constructor(
    private readonly polls: Poll[],
    private readonly next: SpanProcessor,
  ) {}

  onStart(): void {
    return;
  }

  onEnd(span: ReadableSpan): void {
    const traceId = span.spanContext().traceId;
    const request = [...(this.held.get(traceId) ?? []), span];
    if (span.kind !== SpanKind.SERVER) {
      this.held.set(traceId, request);
      return;
    }
    this.held.delete(traceId);
    if (this.polls.some((poll) => poll.isServedIn(request))) {
      return;
    }
    request.forEach((ended) => this.next.onEnd(ended));
  }

  forceFlush(): Promise<void> {
    return this.next.forceFlush();
  }

  shutdown(): Promise<void> {
    return this.next.shutdown();
  }
}
