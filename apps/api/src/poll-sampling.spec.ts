import { ROOT_CONTEXT, SpanKind, TraceFlags, Tracer, trace } from '@opentelemetry/api';
import { InMemorySpanExporter, SimpleSpanProcessor, TracerProvider } from '@opentelemetry/sdk-trace';
import { Poll, PollSampling } from './poll-sampling';

const AMONG_THE_NINETEEN = 'ffffffff000000000000000000000000';
const CALLER = '00000000000000aa';

type Request = { route: string; traceId?: string };

class TracedRequests {
  constructor(private readonly tracer: Tracer) {}

  serve({ route, traceId = AMONG_THE_NINETEEN }: Request): void {
    const caller = trace.setSpanContext(ROOT_CONTEXT, { traceId, spanId: CALLER, traceFlags: TraceFlags.SAMPLED, isRemote: true });
    const server = this.tracer.startSpan('GET', { kind: SpanKind.SERVER }, caller);
    this.tracer.startSpan(`request handler - ${route}`, { attributes: { 'http.route': route } }, trace.setSpan(caller, server)).end();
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
    requests.serve({ route: '/api/catalogue' });

    expect(exported()).toEqual(['request handler - /api/catalogue', 'GET']);
  });

  it('passes on nothing of a healthy, fast poll among the nineteen', () => {
    requests.serve({ route: '/api/orders/today', traceId: AMONG_THE_NINETEEN });

    expect(exported()).toEqual([]);
  });
});
