import { Attributes, Context, SpanKind } from '@opentelemetry/api';
import { Sampler, SamplingDecision, SamplingResult, TraceIdRatioBasedSampler } from '@opentelemetry/sdk-trace';

export class PollSampler implements Sampler {
  private readonly ratio: TraceIdRatioBasedSampler;

  constructor(
    private readonly path: string,
    private readonly oneIn: number,
  ) {
    this.ratio = new TraceIdRatioBasedSampler(1 / oneIn);
  }

  shouldSample(context: Context, traceId: string, _spanName: string, _spanKind: SpanKind, attributes: Attributes): SamplingResult {
    if (attributes['url.path'] !== this.path) {
      return { decision: SamplingDecision.RECORD_AND_SAMPLED };
    }
    if (this.ratio.shouldSample(context, traceId).decision === SamplingDecision.NOT_RECORD) {
      return { decision: SamplingDecision.NOT_RECORD };
    }
    return { decision: SamplingDecision.RECORD_AND_SAMPLED, attributes: { SampleRate: this.oneIn } };
  }

  toString(): string {
    return `PollSampler{${this.path}, 1 in ${this.oneIn}}`;
  }
}
