import { connect } from 'node:net';
import { Controller, Get, INestApplication, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { SimpleSpanProcessor } from '@opentelemetry/sdk-trace';
import { FakeSpanExporter } from '../app/testing/fake-span-exporter';
import { Poll } from './poll';
import { PollSampling } from './poll-sampling';

const AMONG_THE_ONE = '00000000000000000000000000000001';
const AMONG_THE_NINETEEN = 'ffffffff000000000000000000000000';
const CALLER = '00000000000000aa';

@Controller('orders')
class Orders {
  @Get('today')
  today(): string[] {
    return [];
  }
}

@Module({ controllers: [Orders] })
class Api {}

describe('PollSampling, on a Nest api traced by the real instrumentation', () => {
  vi.stubEnv('OTEL_METRICS_EXPORTER', 'none');
  vi.stubEnv('OTEL_LOGS_EXPORTER', 'none');
  const exporter = new FakeSpanExporter();
  const sdk = new NodeSDK({
    spanProcessors: [new PollSampling([new Poll('/api/orders/today', 20)], new SimpleSpanProcessor({ exporter }))],
    instrumentations: [getNodeAutoInstrumentations()],
  });
  let api: INestApplication;

  const poll = (traceId: string) =>
    new Promise<void>((answered) => {
      const socket = connect(api.getHttpServer().address().port, 'localhost', () =>
        socket.end(`GET /api/orders/today HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\ntraceparent: 00-${traceId}-${CALLER}-01\r\n\r\n`),
      );
      socket.resume();
      socket.on('close', () => answered());
    });

  beforeAll(async () => {
    sdk.start();
    api = await NestFactory.create(Api, { logger: false });
    api.setGlobalPrefix('api');
    await api.listen(0);
  });

  afterAll(async () => {
    await api.close();
    await sdk.shutdown();
    vi.unstubAllEnvs();
  });

  it('keeps one healthy, fast poll in twenty, marked with its rate', async () => {
    await poll(AMONG_THE_NINETEEN);
    await poll(AMONG_THE_ONE);

    await vi.waitFor(() => expect(exporter.of(AMONG_THE_ONE).sampleRates()).toContain(20));
    expect(exporter.of(AMONG_THE_ONE).names()).toContain('request handler - /api/orders/today');
    expect(exporter.of(AMONG_THE_NINETEEN).names()).toEqual([]);
  });
});
