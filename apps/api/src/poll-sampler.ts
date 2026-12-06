import { Sampler, SamplingDecision, SamplingResult } from '@opentelemetry/sdk-trace';

export class PollSampler implements Sampler {
  constructor(
    private readonly path: string,
    private readonly oneIn: number,
  ) {}

  shouldSample(): SamplingResult {
    return { decision: SamplingDecision.RECORD_AND_SAMPLED };
  }

  toString(): string {
    return `PollSampler{${this.path}, 1 in ${this.oneIn}}`;
  }
}
