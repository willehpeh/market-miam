import { ExportResult, ExportResultCode } from '@opentelemetry/core';
import { ReadableSpan, SpanExporter } from '@opentelemetry/sdk-trace';

export class FakeSpanExporter implements SpanExporter {
  constructor(private readonly exported: ReadableSpan[] = []) {}

  export(spans: ReadableSpan[], done: (result: ExportResult) => void): void {
    this.exported.push(...spans);
    done({ code: ExportResultCode.SUCCESS });
  }

  shutdown(): Promise<void> {
    return Promise.resolve();
  }

  of(traceId: string): FakeSpanExporter {
    return new FakeSpanExporter(this.exported.filter((span) => span.spanContext().traceId === traceId));
  }

  names(): string[] {
    return this.exported.map((span) => span.name);
  }

  sampleRates(): unknown[] {
    return this.exported.map((span) => span.attributes['SampleRate']);
  }
}
