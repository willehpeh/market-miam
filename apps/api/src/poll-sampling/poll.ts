import { TraceIdRatioBasedSampler } from '@opentelemetry/sdk-trace';
import { Answer } from './answer';

export class Poll {
  private readonly share: TraceIdRatioBasedSampler;

  constructor(
    private readonly route: string,
    private readonly oneIn: number,
  ) {
    this.share = new TraceIdRatioBasedSampler(1 / oneIn);
  }

  isAnsweredBy(answer: Answer): boolean {
    return answer.wasRoutedTo(this.route);
  }

  keeps(answer: Answer): boolean {
    if (!answer.wasHealthyAndFast()) {
      return true;
    }
    if (!answer.isAmong(this.share)) {
      return false;
    }
    answer.standFor(this.oneIn);
    return true;
  }
}
