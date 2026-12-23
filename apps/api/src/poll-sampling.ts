import { AttributeValue, ROOT_CONTEXT, SpanKind } from '@opentelemetry/api';
import { hrTimeToMilliseconds } from '@opentelemetry/core';
import { ReadableSpan, SamplingDecision, Span, SpanProcessor, TraceIdRatioBasedSampler } from '@opentelemetry/sdk-trace';

const RED_FROM = 400;
const SLOW_AFTER_MS = 500;

class Answer {
  constructor(
    private readonly server: ReadableSpan,
    private readonly routes: (AttributeValue | undefined)[],
  ) {}

  wasRoutedTo(route: string): boolean {
    return this.routes.includes(route);
  }

  wasHealthyAndFast(): boolean {
    return Number(this.server.attributes['http.response.status_code']) < RED_FROM && hrTimeToMilliseconds(this.server.duration) <= SLOW_AFTER_MS;
  }

  isAmong(kept: TraceIdRatioBasedSampler): boolean {
    return kept.shouldSample(ROOT_CONTEXT, this.server.spanContext().traceId).decision !== SamplingDecision.NOT_RECORD;
  }

  standFor(requests: number): void {
    this.server.attributes['SampleRate'] = requests;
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

  isAnsweredBy(answer: Answer): boolean {
    return answer.wasRoutedTo(this.route);
  }

  sample(answer: Answer): boolean {
    if (!answer.wasHealthyAndFast()) {
      return true;
    }
    if (!answer.isAmong(this.kept)) {
      return false;
    }
    answer.standFor(this.oneIn);
    return true;
  }
}

class TracedRequest {
  private readonly routes: (AttributeValue | undefined)[] = [];
  private readonly held: ReadableSpan[] = [];
  private open = 0;
  private kept?: boolean;

  constructor(private readonly polls: Poll[]) {}

  starts(span: Span): void {
    this.open += 1;
    this.routes.push(span.attributes['http.route']);
  }

  ends(span: ReadableSpan): ReadableSpan[] {
    this.open -= 1;
    if (this.kept !== undefined) {
      return this.kept ? [span] : [];
    }
    this.held.push(span);
    if (span.kind !== SpanKind.SERVER) {
      return [];
    }
    this.kept = this.sample(new Answer(span, this.routes));
    return this.kept ? this.held.splice(0) : [];
  }

  isOver(): boolean {
    return this.kept !== undefined && this.open === 0;
  }

  heldUnanswered(): ReadableSpan[] {
    return this.held;
  }

  private sample(answer: Answer): boolean {
    const poll = this.polls.find((candidate) => candidate.isAnsweredBy(answer));
    return !poll || poll.sample(answer);
  }
}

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
