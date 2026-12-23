import { ROOT_CONTEXT, SpanKind } from '@opentelemetry/api';
import { hrTimeToMilliseconds } from '@opentelemetry/core';
import { ReadableSpan, SamplingDecision, SpanProcessor, TraceIdRatioBasedSampler } from '@opentelemetry/sdk-trace';

const SLOW_AFTER_MS = 500;

export class Poll {
  private readonly ratio: TraceIdRatioBasedSampler;

  constructor(
    private readonly route: string,
    private readonly oneIn: number,
  ) {
    this.ratio = new TraceIdRatioBasedSampler(1 / oneIn);
  }

  isServedIn(request: ReadableSpan[]): boolean {
    return request.some((span) => span.attributes['http.route'] === this.route);
  }

  keeps(traceId: string): boolean {
    return this.ratio.shouldSample(ROOT_CONTEXT, traceId).decision !== SamplingDecision.NOT_RECORD;
  }

  mark(server: ReadableSpan): void {
    server.attributes['SampleRate'] = this.oneIn;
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
    const poll = this.polls.find((served) => served.isServedIn(request));
    if (poll && Number(span.attributes['http.response.status_code']) < 400 && hrTimeToMilliseconds(span.duration) <= SLOW_AFTER_MS) {
      if (!poll.keeps(traceId)) {
        return;
      }
      poll.mark(span);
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
