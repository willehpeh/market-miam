import { ROOT_CONTEXT, SpanKind, TraceFlags, Tracer, trace } from '@opentelemetry/api';
import { InMemorySpanExporter, SimpleSpanProcessor, TracerProvider } from '@opentelemetry/sdk-trace';
import { Poll, PollSampling } from './poll-sampling';

const AMONG_THE_ONE = '00000000000000000000000000000001';
const AMONG_THE_NINETEEN = 'ffffffff000000000000000000000000';
const AMONG_ONE_IN_TEN_ONLY = '00000000000000000000000010000000';
const CALLER = '00000000000000aa';
const RECEIVED = new Date('2026-12-23T10:00:00Z');

type Request = { route: string; traceId?: string; status?: number; tookMs?: number };

class TracedRequests {
  constructor(private readonly tracer: Tracer) {}

  serve({ route, traceId = AMONG_THE_NINETEEN, status = 200, tookMs = 20 }: Request): void {
    const caller = trace.setSpanContext(ROOT_CONTEXT, { traceId, spanId: CALLER, traceFlags: TraceFlags.SAMPLED, isRemote: true });
    const server = this.tracer.startSpan('GET', { kind: SpanKind.SERVER, startTime: RECEIVED }, caller);
    this.tracer.startSpan(`request handler - ${route}`, { attributes: { 'http.route': route } }, trace.setSpan(caller, server)).end();
    server.setAttribute('http.response.status_code', status);
    server.end(new Date(RECEIVED.getTime() + tookMs));
  }
}

describe('PollSampling', () => {
  const exporter = new InMemorySpanExporter();
  const sampling = new PollSampling(
    [new Poll('/api/orders/today', 20), new Poll('/api/public/storefront/:subdomain', 10)],
    new SimpleSpanProcessor({ exporter }),
  );
  const provider = new TracerProvider({ spanProcessors: [sampling] });
  const tracer = provider.getTracer('api');
  const requests = new TracedRequests(tracer);
  const exported = () => exporter.getFinishedSpans().map((span) => span.name);
  const sampleRates = () => exporter.getFinishedSpans().map((span) => span.attributes['SampleRate']);

  beforeEach(() => exporter.reset());

  it('passes on every span of a request that is not a poll', () => {
    requests.serve({ route: '/api/catalogue' });

    expect(exported()).toEqual(['request handler - /api/catalogue', 'GET']);
  });

  it('passes on nothing of a healthy, fast poll among the nineteen', () => {
    requests.serve({ route: '/api/orders/today', traceId: AMONG_THE_NINETEEN, tookMs: 500 });

    expect(exported()).toEqual([]);
  });

  it('passes on every span of a healthy, fast poll among the one, its server span marked with the rate so Honeycomb counts the rest', () => {
    requests.serve({ route: '/api/orders/today', traceId: AMONG_THE_ONE });

    expect(exported()).toEqual(['request handler - /api/orders/today', 'GET']);
    expect(sampleRates()).toEqual([undefined, 20]);
  });

  it('passes on every span of a poll answered 400 or above, unmarked', () => {
    requests.serve({ route: '/api/orders/today', traceId: AMONG_THE_NINETEEN, status: 400 });

    expect(exported()).toEqual(['request handler - /api/orders/today', 'GET']);
    expect(sampleRates()).toEqual([undefined, undefined]);
  });

  it('passes on every span of a poll that took longer than 500 ms, unmarked', () => {
    requests.serve({ route: '/api/orders/today', traceId: AMONG_THE_NINETEEN, tookMs: 501 });

    expect(exported()).toEqual(['request handler - /api/orders/today', 'GET']);
    expect(sampleRates()).toEqual([undefined, undefined]);
  });

  it('samples each poll at its own rate', () => {
    requests.serve({ route: '/api/orders/today', traceId: AMONG_ONE_IN_TEN_ONLY });
    requests.serve({ route: '/api/public/storefront/:subdomain', traceId: AMONG_ONE_IN_TEN_ONLY });

    expect(exported()).toEqual(['request handler - /api/public/storefront/:subdomain', 'GET']);
    expect(sampleRates()).toEqual([undefined, 10]);
  });

  it('passes on a span outside any request as it ends', () => {
    tracer.startSpan('subscription poll').end();

    expect(exported()).toEqual(['subscription poll']);
  });
});
