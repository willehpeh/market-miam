import { ROOT_CONTEXT, Span, SpanKind, TraceFlags, Tracer, trace } from '@opentelemetry/api';
import { SimpleSpanProcessor, TracerProvider } from '@opentelemetry/sdk-trace';
import { FakeSpanExporter } from './fake-span-exporter';
import { Poll, PollSampling } from './poll-sampling';

const AMONG_THE_ONE = '00000000000000000000000000000001';
const AMONG_THE_NINETEEN = 'ffffffff000000000000000000000000';
const AMONG_ONE_IN_TEN_ONLY = '00000000000000000000000010000000';
const CALLER = '00000000000000aa';
const RECEIVED = new Date('2026-12-23T10:00:00Z');

type Request = { route: string; traceId?: string; status?: number; tookMs?: number };

class TracedRequests {
  constructor(private readonly tracer: Tracer) {}

  serve(request: Request): void {
    const { status = 200, tookMs = 20 } = request;
    const server = this.receive(request);
    server.setAttribute('http.response.status_code', status);
    server.end(new Date(RECEIVED.getTime() + tookMs));
  }

  receive({ route, traceId = AMONG_THE_NINETEEN }: Request): Span {
    const caller = trace.setSpanContext(ROOT_CONTEXT, { traceId, spanId: CALLER, traceFlags: TraceFlags.SAMPLED, isRemote: true });
    const server = this.tracer.startSpan('GET', { kind: SpanKind.SERVER, startTime: RECEIVED }, caller);
    this.tracer.startSpan(`request handler - ${route}`, { attributes: { 'http.route': route } }, trace.setSpan(caller, server)).end();
    return server;
  }

  serveWithItsHandlerEndingLast({ route, traceId = AMONG_THE_NINETEEN }: Request): void {
    const caller = trace.setSpanContext(ROOT_CONTEXT, { traceId, spanId: CALLER, traceFlags: TraceFlags.SAMPLED, isRemote: true });
    const server = this.tracer.startSpan('GET', { kind: SpanKind.SERVER, startTime: RECEIVED }, caller);
    const handler = this.tracer.startSpan(`request handler - ${route}`, { attributes: { 'http.route': route } }, trace.setSpan(caller, server));
    server.setAttribute('http.response.status_code', 200);
    server.end(new Date(RECEIVED.getTime() + 20));
    handler.end();
  }
}

describe('PollSampling', () => {
  let exporter: FakeSpanExporter;
  let sampling: PollSampling;
  let tracer: Tracer;
  let requests: TracedRequests;

  beforeEach(() => {
    exporter = new FakeSpanExporter();
    sampling = new PollSampling(
      [new Poll('/api/orders/today', 20), new Poll('/api/public/storefront/:subdomain', 10)],
      new SimpleSpanProcessor({ exporter }),
    );
    tracer = new TracerProvider({ spanProcessors: [sampling] }).getTracer('api');
    requests = new TracedRequests(tracer);
  });

  it('passes on every span of a request that is not a poll', () => {
    requests.serve({ route: '/api/catalogue' });

    expect(exporter.names()).toEqual(['request handler - /api/catalogue', 'GET']);
  });

  it('passes on nothing of a healthy, fast poll among the nineteen', () => {
    requests.serve({ route: '/api/orders/today', traceId: AMONG_THE_NINETEEN, tookMs: 500 });

    expect(exporter.names()).toEqual([]);
  });

  it('passes on nothing of such a poll whose handler span ends after its server span', () => {
    requests.serveWithItsHandlerEndingLast({ route: '/api/orders/today', traceId: AMONG_THE_NINETEEN });

    expect(exporter.names()).toEqual([]);
  });

  it('passes on every span of a healthy, fast poll among the one, its server span marked with the rate so Honeycomb counts the rest', () => {
    requests.serve({ route: '/api/orders/today', traceId: AMONG_THE_ONE });

    expect(exporter.names()).toEqual(['request handler - /api/orders/today', 'GET']);
    expect(exporter.sampleRates()).toEqual([undefined, 20]);
  });

  it('passes on every span of a poll answered 400 or above, unmarked', () => {
    requests.serve({ route: '/api/orders/today', traceId: AMONG_THE_NINETEEN, status: 400 });

    expect(exporter.names()).toEqual(['request handler - /api/orders/today', 'GET']);
    expect(exporter.sampleRates()).toEqual([undefined, undefined]);
  });

  it('passes on every span of a poll that took longer than 500 ms, unmarked', () => {
    requests.serve({ route: '/api/orders/today', traceId: AMONG_THE_NINETEEN, tookMs: 501 });

    expect(exporter.names()).toEqual(['request handler - /api/orders/today', 'GET']);
    expect(exporter.sampleRates()).toEqual([undefined, undefined]);
  });

  it('samples each poll at its own rate', () => {
    requests.serve({ route: '/api/orders/today', traceId: AMONG_ONE_IN_TEN_ONLY });
    requests.serve({ route: '/api/public/storefront/:subdomain', traceId: AMONG_ONE_IN_TEN_ONLY });

    expect(exporter.names()).toEqual(['request handler - /api/public/storefront/:subdomain', 'GET']);
    expect(exporter.sampleRates()).toEqual([undefined, 10]);
  });

  it('passes on a span outside any request as it ends', () => {
    tracer.startSpan('subscription poll').end();

    expect(exporter.names()).toEqual(['subscription poll']);
  });

  it('passes on what it holds of a request still in flight when it shuts down', async () => {
    requests.receive({ route: '/api/orders/today' });

    await sampling.shutdown();

    expect(exporter.names()).toEqual(['request handler - /api/orders/today']);
  });
});
