import { INestApplication, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { SimpleSpanProcessor } from '@opentelemetry/sdk-trace';
import { FakeSpanExporter } from '../../poll-sampling/fake-span-exporter';
import { FakeClock } from '../testing/fake-clock';
import { FakeStorefronts } from './fake-storefronts';
import { PublicStorefrontController } from './public-storefront.controller';
import { StorefrontCache } from './storefront-cache';
import { Storefronts } from './storefronts';

const storefronts = new FakeStorefronts();

@Module({
  controllers: [PublicStorefrontController],
  providers: [{ provide: Storefronts, useValue: new StorefrontCache(storefronts, new FakeClock('2026-12-23T10:00:00.000Z')) }],
})
class Api {}

describe('StorefrontCache, on a Nest api traced by the real instrumentation', () => {
  vi.stubEnv('OTEL_METRICS_EXPORTER', 'none');
  vi.stubEnv('OTEL_LOGS_EXPORTER', 'none');
  const exporter = new FakeSpanExporter();
  const sdk = new NodeSDK({ spanProcessors: [new SimpleSpanProcessor({ exporter })], instrumentations: [getNodeAutoInstrumentations()] });
  let api: INestApplication;

  beforeAll(async () => {
    sdk.start();
    api = await NestFactory.create(Api, { logger: false });
    await api.listen(0);
  });

  afterAll(async () => {
    await api.close();
    await sdk.shutdown();
    vi.unstubAllEnvs();
  });

  it('says on the server span of each read whether it was a cache hit', async () => {
    storefronts.shows('chez-rose', { status: 'published', name: 'Chez Rose', description: '', phone: '', coverPhoto: null, items: [], cartePricesVisible: true, upcomingMarkets: [], editeur: null });
    const read = async () => (await fetch(`${await api.getUrl()}/public/storefront/chez-rose`)).text();

    await read();
    await read();

    await vi.waitFor(() =>
      expect(exporter.marked('cache.hit')).toEqual([
        { span: 'GET', 'cache.hit': false },
        { span: 'GET', 'cache.hit': true },
      ]),
    );
  });
});
