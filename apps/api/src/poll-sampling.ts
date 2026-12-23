import { ROOT_CONTEXT, SpanKind } from '@opentelemetry/api';
import { hrTimeToMilliseconds } from '@opentelemetry/core';
import { ReadableSpan, SamplingDecision, Span, SpanProcessor, TraceIdRatioBasedSampler } from '@opentelemetry/sdk-trace';

const RED_FROM = 400;
const SLOW_AFTER_MS = 500;

class AnsweredRequest {
  constructor(
    private readonly server: ReadableSpan,
    private readonly spans: ReadableSpan[],
  ) {}

  wasRoutedTo(route: string): boolean {
    return this.spans.some((span) => span.attributes['http.route'] === route);
  }

  wasHealthyAndFast(): boolean {
    return Number(this.server.attributes['http.response.status_code']) < RED_FROM && hrTimeToMilliseconds(this.server.duration) <= SLOW_AFTER_MS;
  }

  isAmong(ratio: TraceIdRatioBasedSampler): boolean {
    return ratio.shouldSample(ROOT_CONTEXT, this.server.spanContext().traceId).decision !== SamplingDecision.NOT_RECORD;
  }

  whole(): ReadableSpan[] {
    return this.spans;
  }

  standingFor(requests: number): ReadableSpan[] {
    this.server.attributes['SampleRate'] = requests;
    return this.spans;
  }
}

export class Poll {
  private readonly kept: TraceIdRatioBasedSampler;

  constructor(
    private readonly route: string,
    private readonly oneIn: number,
  ) {
    this.kept = new TraceIdRatioBasedSampler(1 / oneIn);
  }

  isAnsweredBy(request: AnsweredRequest): boolean {
    return request.wasRoutedTo(this.route);
  }

  sampled(request: AnsweredRequest): ReadableSpan[] {
    if (!request.wasHealthyAndFast()) {
      return request.whole();
    }
    return request.isAmong(this.kept) ? request.standingFor(this.oneIn) : [];
  }
}

export class PollSampling implements SpanProcessor {
  private readonly inFlight = new Map<string, ReadableSpan[]>();

  constructor(
    private readonly polls: Poll[],
    private readonly next: SpanProcessor,
  ) {}

  onStart(span: Span): void {
    if (span.kind === SpanKind.SERVER) {
      this.inFlight.set(span.spanContext().traceId, []);
    }
  }

  onEnd(span: ReadableSpan): void {
    const traceId = span.spanContext().traceId;
    const ended = this.inFlight.get(traceId);
    if (!ended) {
      this.next.onEnd(span);
      return;
    }
    ended.push(span);
    if (span.kind === SpanKind.SERVER) {
      this.inFlight.delete(traceId);
      this.sampled(new AnsweredRequest(span, ended)).forEach((kept) => this.next.onEnd(kept));
    }
  }

  forceFlush(): Promise<void> {
    return this.next.forceFlush();
  }

  shutdown(): Promise<void> {
    [...this.inFlight.values()].flat().forEach((held) => this.next.onEnd(held));
    this.inFlight.clear();
    return this.next.shutdown();
  }

  private sampled(request: AnsweredRequest): ReadableSpan[] {
    const poll = this.polls.find((candidate) => candidate.isAnsweredBy(request));
    return poll ? poll.sampled(request) : request.whole();
  }
}
