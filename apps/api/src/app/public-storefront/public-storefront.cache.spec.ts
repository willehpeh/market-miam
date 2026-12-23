import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DomainEvent, EventStore } from '@market-miam/event-sourcing';
import { InMemorySubdomainRegistry } from '@market-miam/vendors';
import { bootApiTestApp } from '../testing/api-test-app';
import { FakeClock } from '../testing/fake-clock';
import { Subscriptions } from '../event-sourcing/subscriptions';

describe('Public storefront, cached', () => {
  let app: INestApplication;
  let clock: FakeClock;

  beforeEach(async () => {
    clock = new FakeClock('2026-06-23T09:00:00.000Z');
    app = await bootApiTestApp({ clock, cachesStorefronts: true });
  });

  afterEach(async () => {
    await app.close();
  });

  const named = (name: string) => ({ type: 'StorefrontInformationEdited', payload: { name, description: 'Fresh bread daily', phone: '0102030405' }, version: 1 });

  async function recorded(events: DomainEvent[], after: number): Promise<void> {
    await app.get(EventStore).append('storefront-acme-bakery', events, after, { vendorId: 'acme-bakery' });
    await app.get(Subscriptions).drain();
  }

  const nameRead = async () => (await request(app.getHttpServer()).get('/public/storefront/acme').expect(200)).body.name;

  it('answers a published storefront as it was for 30 seconds after a read, then as it has become', async () => {
    await recorded([{ type: 'StorefrontOpened', payload: { vendorId: 'acme-bakery' }, version: 1 }, named('Acme Bakery'), { type: 'StorefrontPublished', payload: {}, version: 1 }], 0);
    await app.get(InMemorySubdomainRegistry).register('acme', 'acme-bakery');
    await nameRead();

    await recorded([named('Acme Boulangerie')], 3);
    clock.moveTo('2026-06-23T09:00:29.999Z');
    const within = await nameRead();
    clock.moveTo('2026-06-23T09:00:30.000Z');
    const after = await nameRead();

    expect([within, after]).toEqual(['Acme Bakery', 'Acme Boulangerie']);
  });
});
