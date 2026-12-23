import { ROOT_CONTEXT, SpanKind, Tracer, trace } from '@opentelemetry/api';
import { InMemorySpanExporter, SimpleSpanProcessor, SpanProcessor, TracerProvider } from '@opentelemetry/sdk-trace';

class Poll {
  constructor(
    private readonly route: string,
    private readonly oneIn: number,
  ) {}
}

class PollSampling implements SpanProcessor {
  constructor(
    private readonly polls: Poll[],
    private readonly next: SpanProcessor,
  ) {}

  onStart(): void {
    return;
  }

  onEnd(): void {
    return;
  }

  forceFlush(): Promise<void> {
    return this.next.forceFlush();
  }

  shutdown(): Promise<void> {
    return this.next.shutdown();
  }
}

class TracedRequests {
  constructor(private readonly tracer: Tracer) {}

  serve(route: string): void {
    const server = this.tracer.startSpan('GET', { kind: SpanKind.SERVER });
    this.tracer.startSpan(`request handler - ${route}`, { attributes: { 'http.route': route } }, trace.setSpan(ROOT_CONTEXT, server)).end();
    server.end();
  }
}

describe('PollSampling', () => {
  const exporter = new InMemorySpanExporter();
  const sampling = new PollSampling([new Poll('/api/orders/today', 20)], new SimpleSpanProcessor({ exporter }));
  const provider = new TracerProvider({ spanProcessors: [sampling] });
  const requests = new TracedRequests(provider.getTracer('api'));
  const exported = () => exporter.getFinishedSpans().map((span) => span.name);

  beforeEach(() => exporter.reset());

  it('passes on every span of a request that is not a poll', () => {
    requests.serve('/api/catalogue');

    expect(exported()).toEqual(['request handler - /api/catalogue', 'GET']);
  });
});
