import { ROOT_CONTEXT, SpanKind } from '@opentelemetry/api';
import { SamplingDecision } from '@opentelemetry/sdk-trace';
import { PollSampler } from './poll-sampler';

const AMONG_THE_ONE = '00000000000000000000000000000001';
const AMONG_THE_NINETEEN = 'ffffffff000000000000000000000000';

describe('PollSampler', () => {
  const sampler = new PollSampler('/api/orders/today', 20);
  const sample = (traceId: string, path: string) =>
    sampler.shouldSample(ROOT_CONTEXT, traceId, 'GET', SpanKind.SERVER, { 'url.path': path });

  it('keeps every trace of any other request', () => {
    expect(sample(AMONG_THE_NINETEEN, '/api/public/storefront/acme')).toEqual({ decision: SamplingDecision.RECORD_AND_SAMPLED });
  });

  it('keeps one poll in twenty, marked with its rate so Honeycomb counts the rest', () => {
    expect(sample(AMONG_THE_ONE, '/api/orders/today')).toEqual({
      decision: SamplingDecision.RECORD_AND_SAMPLED,
      attributes: { SampleRate: 20 },
    });
  });

  it('drops the other nineteen polls', () => {
    expect(sample(AMONG_THE_NINETEEN, '/api/orders/today').decision).toBe(SamplingDecision.NOT_RECORD);
  });

  it('drops the other nineteen polls of a path with a parameter, whatever it names', () => {
    const storefrontReads = new PollSampler('/api/public/storefront/:subdomain', 20);

    const { decision } = storefrontReads.shouldSample(ROOT_CONTEXT, AMONG_THE_NINETEEN, 'GET', SpanKind.SERVER, { 'url.path': '/api/public/storefront/acme' });

    expect(decision).toBe(SamplingDecision.NOT_RECORD);
  });
});
