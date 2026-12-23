import { ReadableSpan, SpanProcessor } from '@opentelemetry/sdk-trace';

export class Poll {
  constructor(
    private readonly route: string,
    private readonly oneIn: number,
  ) {}
}

export class PollSampling implements SpanProcessor {
  constructor(
    private readonly polls: Poll[],
    private readonly next: SpanProcessor,
  ) {}

  onStart(): void {
    return;
  }

  onEnd(span: ReadableSpan): void {
    this.next.onEnd(span);
  }

  forceFlush(): Promise<void> {
    return this.next.forceFlush();
  }

  shutdown(): Promise<void> {
    return this.next.shutdown();
  }
}
