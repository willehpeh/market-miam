import { AttributeValue, ROOT_CONTEXT } from '@opentelemetry/api';
import { hrTimeToMilliseconds } from '@opentelemetry/core';
import { ReadableSpan, SamplingDecision, TraceIdRatioBasedSampler } from '@opentelemetry/sdk-trace';

const RED_FROM = 400;
const SLOW_AFTER_MS = 500;

export class Answer {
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

  isAmong(share: TraceIdRatioBasedSampler): boolean {
    return share.shouldSample(ROOT_CONTEXT, this.server.spanContext().traceId).decision !== SamplingDecision.NOT_RECORD;
  }

  standFor(requests: number): void {
    this.server.attributes['SampleRate'] = requests;
  }
}
