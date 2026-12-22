import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { CommandGateway, DomainEvent, EventStore } from '@market-miam/event-sourcing';
import { MarkItemAsSoldOut, SetMarketDayMenu } from '@market-miam/market-days';
import { InMemorySubdomainRegistry } from '@market-miam/vendors';
import { bootApiTestApp, fixedClock } from '../testing/api-test-app';
import { Subscriptions } from '../event-sourcing/subscriptions';

describe('Public storefront', () => {
  let app: INestApplication;

  beforeEach(async () => {
    app = await bootApiTestApp({ clock: fixedClock });
  });

  afterEach(async () => {
    await app.close();
  });

  const opened = { type: 'StorefrontOpened', payload: { vendorId: 'acme-bakery' }, version: 1 };
  const infoEdited = { type: 'StorefrontInformationEdited', payload: { name: 'Acme Bakery', description: 'Fresh bread daily', phone: '0102030405' }, version: 1 };
  const coverSet = { type: 'StorefrontCoverPhotoSet', payload: { imageReference: 'v7/cover' }, version: 1 };
  const published = { type: 'StorefrontPublished', payload: {}, version: 1 };
  // Weekly Tuesday market starting today (fixedClock = 2026-06-23, a Tuesday).
  const scheduleRegistered = {
    type: 'MarketScheduleRegistered',
    payload: {
      scheduleId: 'schedule-1',
      startDate: '2026-06-23',
      market: { id: 'market-1', name: 'Marché de Belleville', streetAddress: 'Boulevard de Belleville', codePostal: '75011', town: 'Paris', pitch: 'B12' },
      days: [{ day: 'TUE', startTime: '07:00', endTime: '14:30' }],
      frequency: { weeks: 1 },
    },
    version: 1,
  };

  async function seedStorefront(events: DomainEvent[], subdomain = 'acme'): Promise<void> {
    await app.get(EventStore).append('storefront-acme-bakery', events, 0, { vendorId: 'acme-bakery' });
    await app.get(Subscriptions).drain();
    await app.get(InMemorySubdomainRegistry).register(subdomain, 'acme-bakery');
  }

  async function seedCatalogue(events: DomainEvent[]): Promise<void> {
    await app.get(EventStore).append('catalogue-acme-bakery', events, 0, { vendorId: 'acme-bakery' });
    await app.get(Subscriptions).drain();
  }

  async function seedSchedule(events: DomainEvent[]): Promise<void> {
    await app.get(EventStore).append('calendar-acme-bakery', events, 0, { vendorId: 'acme-bakery' });
    await app.get(Subscriptions).drain();
  }

  async function seedMarketDay(marketId: string, date: string, events: DomainEvent[]): Promise<void> {
    await app.get(EventStore).append(`market-day/acme-bakery/${marketId}/${date}`, events, 0, { vendorId: 'acme-bakery' });
    await app.get(Subscriptions).drain();
  }

  it('returns the published storefront for a resolved subdomain', async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    expect(res.body).toEqual({
      status: 'published',
      name: 'Acme Bakery',
      description: 'Fresh bread daily',
      phone: '0102030405',
      coverPhoto: 'v7/cover',
      items: [],
      cartePricesVisible: true,
      upcomingMarkets: [],
      editeur: null,
    });
  });

  describe('the éditeur block of its mentions légales', () => {
    const identity = {
      vendorId: 'acme-bakery',
      siret: '73282932000074',
      siren: '732829320',
      vatNumber: 'FR44732829320',
      legalName: 'Marie Dupont',
      street: '12 rue des Halles',
      codePostal: '92330',
      town: 'Sceaux',
      contactEmail: 'contact@chez-marie.fr',
      phone: '06 12 34 56 78',
      vatRegime: 'assujetti',
      mediatorName: null,
      mediatorUrl: null,
      legalForm: null,
      shareCapital: null,
      registryCity: null,
      legalRepresentative: null,
    };

    async function seedLegalIdentity(payload: Record<string, unknown>): Promise<void> {
      await app.get(EventStore).append(
        'vendor-acme-bakery',
        [{ type: 'VendorLegalIdentityProvided', payload, version: 1 }],
        0,
        { vendorId: 'acme-bakery' },
      );
      await app.get(Subscriptions).drain();
    }

    it('names a sole trader as éditeur and as directeur de la publication', async () => {
      await seedStorefront([opened, infoEdited, published]);
      await seedLegalIdentity(identity);

      const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);

      expect(res.body.editeur).toEqual({
        legalName: 'Marie Dupont',
        address: '12 rue des Halles, 92330 Sceaux',
        siret: '73282932000074',
        contactEmail: 'contact@chez-marie.fr',
        phone: '06 12 34 56 78',
        publicationDirector: 'Marie Dupont',
        vatRegime: 'assujetti',
        vatNumber: 'FR44732829320',
        company: null,
        mediator: null,
      });
    });

    it("names a société's legal representative as directeur, with its registration and médiateur", async () => {
      await seedStorefront([opened, infoEdited, published]);
      await seedLegalIdentity({
        ...identity,
        legalName: 'Chez Marie SARL',
        vatRegime: 'franchise',
        vatNumber: null,
        mediatorName: 'CM2C',
        mediatorUrl: 'https://www.cm2c.net',
        legalForm: 'SARL',
        shareCapital: '5000',
        registryCity: 'Nanterre',
        legalRepresentative: 'Marie Dupont',
      });

      const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);

      expect(res.body.editeur).toEqual({
        legalName: 'Chez Marie SARL',
        address: '12 rue des Halles, 92330 Sceaux',
        siret: '73282932000074',
        contactEmail: 'contact@chez-marie.fr',
        phone: '06 12 34 56 78',
        publicationDirector: 'Marie Dupont',
        vatRegime: 'franchise',
        vatNumber: null,
        company: { legalForm: 'SARL', shareCapital: '5000', registryCity: 'Nanterre', siren: '732829320' },
        mediator: { name: 'CM2C', url: 'https://www.cm2c.net' },
      });
    });
  });

  // fixedClock is 2026-06-23T09:00Z — 11:00 in Paris, mid-market for a 07:00–14:30 day.
  it('keeps today\'s market until it ends, badged in progress, keeping the first five days', async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);
    await seedSchedule([scheduleRegistered]);

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    expect(res.body.upcomingMarkets.map((m: { date: string; inProgress: boolean }) => [m.date, m.inProgress])).toEqual([
      ['2026-06-23', true], ['2026-06-30', false], ['2026-07-07', false], ['2026-07-14', false], ['2026-07-21', false],
    ]);
    expect(res.body.upcomingMarkets[0]).toEqual({
      marketId: 'market-1', date: '2026-06-23', weekday: 'TUE', marketName: 'Marché de Belleville',
      startTime: '07:00', endTime: '14:30',
      street: 'Boulevard de Belleville', town: 'Paris', pitch: 'B12',
      cancelled: false, inProgress: true, opensToday: false, items: [], soldOutItemIds: [], soldOutVariantIds: {},
      pause: { kind: 'none' },
    });
  });

  it('drops today\'s market once it has ended', async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);
    // Same weekly Tuesday market, but over by 09:00 Paris — 11:00 is past its end.
    await seedSchedule([{
      ...scheduleRegistered,
      payload: { ...scheduleRegistered.payload, days: [{ day: 'TUE', startTime: '06:00', endTime: '09:00' }] },
    }]);

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    expect(res.body.upcomingMarkets.map((m: { date: string }) => m.date)).toEqual([
      '2026-06-30', '2026-07-07', '2026-07-14', '2026-07-21', '2026-07-28',
    ]);
  });

  // The vendor packed up: the customer reads a closed day as over, so it leaves the list
  // entirely rather than sitting there badged *En cours* until 14:30 (decision 11). The
  // day behind it is promoted, so the list still offers five.
  it('drops a closed market day, and still lists five', async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);
    await seedSchedule([scheduleRegistered]);
    await seedMarketDay('market-1', '2026-06-23', [
      { type: 'MarketDayClosed', payload: { marketId: 'market-1', date: '2026-06-23', time: '11:00' }, version: 1 },
    ]);

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    expect(res.body.upcomingMarkets.map((m: { date: string }) => m.date)).toEqual([
      '2026-06-30', '2026-07-07', '2026-07-14', '2026-07-21', '2026-07-28',
    ]);
  });

  it('keeps today\'s market before it starts, not yet badged in progress', async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);
    // Evening market: at 11:00 Paris it hasn't started — listed, but not "En cours".
    await seedSchedule([{
      ...scheduleRegistered,
      payload: { ...scheduleRegistered.payload, days: [{ day: 'TUE', startTime: '18:00', endTime: '22:00' }] },
    }]);

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    expect(res.body.upcomingMarkets[0]).toMatchObject({ date: '2026-06-23', inProgress: false });
  });

  it('never badges a cancelled market day in progress, even during its hours', async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);
    await seedSchedule([
      scheduleRegistered,
      { type: 'AbsenceDeclared', payload: { scheduleId: 'schedule-1', from: '2026-06-23', to: '2026-06-23' }, version: 1 },
    ]);

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    expect(res.body.upcomingMarkets[0]).toMatchObject({ date: '2026-06-23', cancelled: true, inProgress: false });
  });

  it('keeps a market through its final minute — gone only after endTime', async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);
    // endTime 11:00 is exactly the fixed clock's Paris wall time: still on, still badged.
    await seedSchedule([{
      ...scheduleRegistered,
      payload: { ...scheduleRegistered.payload, days: [{ day: 'TUE', startTime: '07:00', endTime: '11:00' }] },
    }]);

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    expect(res.body.upcomingMarkets[0]).toMatchObject({ date: '2026-06-23', inProgress: true });
  });

  it('keeps an untimed market day through its whole calendar day', async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);
    await seedSchedule([{
      ...scheduleRegistered,
      payload: { ...scheduleRegistered.payload, days: [{ day: 'TUE' }] },
    }]);

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    expect(res.body.upcomingMarkets[0]).toMatchObject({ date: '2026-06-23', inProgress: true });
  });

  it('lists the menu the vendor set for a market day, keeping the carte separate', async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);
    await seedSchedule([scheduleRegistered]);
    await seedCatalogue([
      { type: 'ItemAddedToCatalogue', payload: { itemId: 'item-1', name: 'Bœuf bourguignon', description: 'Mijoté 7 heures', price: 1300, imageReference: 'v7/item-1' }, version: 1 },
      { type: 'ItemAddedToCatalogue', payload: { itemId: 'item-2', name: 'Tarte tatin', description: 'Aux pommes', price: 600 }, version: 1 },
    ]);
    await app.get(CommandGateway).execute(new SetMarketDayMenu({
      vendorId: 'acme-bakery', itemIds: ['item-1'], marketId: 'market-1', date: '2026-06-30',
    }));
    await app.get(Subscriptions).drain();

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    expect(res.body.upcomingMarkets.map((m: { date: string; items: { name: string }[] }) => ({ date: m.date, items: m.items.map(item => item.name) }))).toEqual([
      { date: '2026-06-23', items: [] },
      { date: '2026-06-30', items: ['Bœuf bourguignon'] },
      { date: '2026-07-07', items: [] },
      { date: '2026-07-14', items: [] },
      { date: '2026-07-21', items: [] },
    ]);
    expect(res.body.items).toHaveLength(2);
  });

  // Dispatched through the gateway, not the availability route: this spec's subject is
  // the storefront read, so it takes the shortest honest path to a populated log — the
  // same stance as the menu test above. The route has its own spec.
  it("shows which of today's items sold out during service", async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);
    await seedSchedule([scheduleRegistered]);
    await seedCatalogue([
      { type: 'ItemAddedToCatalogue', payload: { itemId: 'item-1', name: 'Bœuf bourguignon', description: 'Mijoté 7 heures', price: 1300 }, version: 1 },
      { type: 'ItemAddedToCatalogue', payload: { itemId: 'item-2', name: 'Tarte tatin', description: 'Aux pommes', price: 600 }, version: 1 },
    ]);
    await app.get(CommandGateway).execute(new SetMarketDayMenu({
      vendorId: 'acme-bakery', itemIds: ['item-1', 'item-2'], marketId: 'market-1', date: '2026-06-23',
    }));
    await app.get(CommandGateway).execute(new MarkItemAsSoldOut('acme-bakery', 'item-1', 'market-1', '2026-06-23'));
    await app.get(Subscriptions).drain();

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    expect(res.body.upcomingMarkets[0]).toMatchObject({
      date: '2026-06-23',
      items: [expect.objectContaining({ itemId: 'item-1' }), expect.objectContaining({ itemId: 'item-2' })],
      soldOutItemIds: ['item-1'],
    });
  });

  it("shows which variants of today's dishes sold out during service", async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);
    await seedSchedule([scheduleRegistered]);
    await seedCatalogue([
      { type: 'ItemAddedToCatalogue', payload: { itemId: 'pizza', name: 'Pizza', description: '', variants: [
        { id: 'petite-id', name: 'Petite', description: '', price: 900 },
        { id: 'grande-id', name: 'Grande', description: '', price: 1200 },
      ] }, version: 1 },
    ]);
    await seedMarketDay('market-1', '2026-06-23', [
      { type: 'MarketDayMenuSet', payload: { itemIds: ['pizza'], marketId: 'market-1', date: '2026-06-23' }, version: 1 },
      { type: 'VariantMarkedAsSoldOut', payload: { itemId: 'pizza', variantId: 'grande-id', marketId: 'market-1', date: '2026-06-23', time: '09:00' }, version: 1 },
    ]);

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    expect(res.body.upcomingMarkets[0]).toMatchObject({
      date: '2026-06-23',
      soldOutVariantIds: { pizza: ['grande-id'] },
    });
  });

  it("lists today's dish with every variant sold out among the sold-out dishes", async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);
    await seedSchedule([scheduleRegistered]);
    await seedCatalogue([
      { type: 'ItemAddedToCatalogue', payload: { itemId: 'pizza', name: 'Pizza', description: '', variants: [
        { id: 'petite-id', name: 'Petite', description: '', price: 900 },
        { id: 'grande-id', name: 'Grande', description: '', price: 1200 },
      ] }, version: 1 },
    ]);
    await seedMarketDay('market-1', '2026-06-23', [
      { type: 'MarketDayMenuSet', payload: { itemIds: ['pizza'], marketId: 'market-1', date: '2026-06-23' }, version: 1 },
      { type: 'VariantMarkedAsSoldOut', payload: { itemId: 'pizza', variantId: 'petite-id', marketId: 'market-1', date: '2026-06-23', time: '09:00' }, version: 1 },
      { type: 'VariantMarkedAsSoldOut', payload: { itemId: 'pizza', variantId: 'grande-id', marketId: 'market-1', date: '2026-06-23', time: '09:30' }, version: 2 },
    ]);

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    expect(res.body.upcomingMarkets[0]).toMatchObject({
      date: '2026-06-23',
      soldOutItemIds: ['pizza'],
      soldOutVariantIds: { pizza: ['petite-id', 'grande-id'] },
    });
  });

  it("answers today's market's online orders paused, as Ordering holds the pause", async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);
    await seedSchedule([scheduleRegistered]);
    await app.get(EventStore).append(
      'ordering-online-orders-pause/acme-bakery/market-1/2026-06-23',
      [{ type: 'OnlineOrdersPaused', payload: { marketId: 'market-1', date: '2026-06-23', pausedAt: '2026-06-23T08:55:00.000Z', until: '2026-06-23T09:20:00.000Z' }, version: 1 }],
      0,
      { vendorId: 'acme-bakery' },
    );

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    expect(res.body.upcomingMarkets[0]).toMatchObject({ date: '2026-06-23', pause: { kind: 'timed', until: '2026-06-23T09:20:00.000Z' } });
  });

  it('answers each variant’s id, on the carte and a market day’s menu', async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);
    await seedSchedule([scheduleRegistered]);
    await seedCatalogue([
      { type: 'ItemAddedToCatalogue', payload: { itemId: 'pizza', name: 'Pizza', description: '', variants: [
        { id: 'petite-id', name: 'Petite', description: '', price: 900 },
        { id: 'grande-id', name: 'Grande', description: '', price: 1200 },
      ] }, version: 1 },
    ]);
    await seedMarketDay('market-1', '2026-06-23', [
      { type: 'MarketDayMenuSet', payload: { itemIds: ['pizza'], marketId: 'market-1', date: '2026-06-23' }, version: 1 },
    ]);

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    const variants = [{ id: 'petite-id', name: 'Petite' }, { id: 'grande-id', name: 'Grande' }];
    expect(res.body.items).toMatchObject([{ itemId: 'pizza', variants }]);
    expect(res.body.upcomingMarkets[0]).toMatchObject({ date: '2026-06-23', items: [{ itemId: 'pizza', variants }] });
  });

  it('keeps a market day the vendor declared absent from, flagged as cancelled', async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);
    await seedSchedule([
      scheduleRegistered,
      { type: 'AbsenceDeclared', payload: { scheduleId: 'schedule-1', from: '2026-06-30', to: '2026-06-30' }, version: 1 },
    ]);

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    expect(res.body.upcomingMarkets.map((m: { date: string; cancelled: boolean }) => [m.date, m.cancelled])).toEqual([
      ['2026-06-23', false], ['2026-06-30', true], ['2026-07-07', false], ['2026-07-14', false], ['2026-07-21', false],
    ]);
  });

  // Allergens travel with each dish (INCO 1169/2011): declared, or null for a dish added
  // before they existed, which the page must not read as "none".
  it('includes the catalogue items on a published storefront, with their allergens', async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);
    await seedCatalogue([
      { type: 'ItemAddedToCatalogue', payload: { itemId: 'item-1', name: 'Bœuf bourguignon', description: 'Mijoté 7 heures', price: 1300, imageReference: 'v7/item-1', allergens: ['celery', 'sulphites'] }, version: 1 },
      { type: 'ItemAddedToCatalogue', payload: { itemId: 'item-2', name: 'Tarte tatin', description: 'Aux pommes', price: 600 }, version: 1 },
    ]);

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    expect(res.body.items).toEqual([
      { itemId: 'item-1', name: 'Bœuf bourguignon', description: 'Mijoté 7 heures', price: 1300, imageReference: 'v7/item-1', allergens: ['celery', 'sulphites'] },
      { itemId: 'item-2', name: 'Tarte tatin', description: 'Aux pommes', price: 600, imageReference: '', allergens: null },
    ]);
  });

  it('carries no dish\'s VAT rate to the customer page, on the carte or a day\'s menu', async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);
    await seedSchedule([scheduleRegistered]);
    await seedCatalogue([
      { type: 'ItemAddedToCatalogue', payload: { itemId: 'item-1', name: 'Bœuf bourguignon', description: 'Mijoté 7 heures', price: 1300 }, version: 1 },
      { type: 'VatRatesSet', payload: { usualVatBasisPoints: 1000, dishVatBasisPoints: { 'item-1': 550 } }, version: 1 },
    ]);
    await app.get(CommandGateway).execute(new SetMarketDayMenu({
      vendorId: 'acme-bakery', itemIds: ['item-1'], marketId: 'market-1', date: '2026-06-30',
    }));
    await app.get(Subscriptions).drain();

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    expect([res.body.items[0], res.body.upcomingMarkets[1].items[0]]).toEqual([
      { itemId: 'item-1', name: 'Bœuf bourguignon', description: 'Mijoté 7 heures', price: 1300, imageReference: '', allergens: null },
      { itemId: 'item-1', name: 'Bœuf bourguignon', description: 'Mijoté 7 heures', price: 1300, imageReference: '', allergens: null },
    ]);
  });

  // The prices stay on the wire either way — the flag says whether the carte draws them,
  // so the day a vendor turns them back on the figures are already there. The featured
  // market card is not governed by it: that price is the market's, not the carte's.
  it('tells the customer page that a storefront quotes its carte prices by default', async () => {
    await seedStorefront([opened, infoEdited, coverSet, published]);

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);

    expect(res.body.cartePricesVisible).toBe(true);
  });

  it('tells the customer page when the vendor has hidden them, still carrying the prices', async () => {
    await seedStorefront([opened, infoEdited, coverSet, published, { type: 'CartePricesHidden', payload: {}, version: 1 }]);
    await seedCatalogue([
      { type: 'ItemAddedToCatalogue', payload: { itemId: 'item-1', name: 'Bœuf bourguignon', description: 'Mijoté', price: 1300 }, version: 1 },
    ]);

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);

    expect(res.body.cartePricesVisible).toBe(false);
    expect(res.body.items).toEqual([
      { itemId: 'item-1', name: 'Bœuf bourguignon', description: 'Mijoté', price: 1300, imageReference: '', allergens: null },
    ]);
  });

  it('returns coming-soon, keeping the title, for a resolved but unpublished storefront', async () => {
    await seedStorefront([opened, infoEdited]);

    const res = await request(app.getHttpServer()).get('/public/storefront/acme').expect(200);
    expect(res.body).toEqual({ status: 'coming-soon', name: 'Acme Bakery' });
  });

  it('returns coming-soon with no title when the subdomain resolves to a vendor with no storefront', async () => {
    await app.get(InMemorySubdomainRegistry).register('ghost', 'ghost-vendor');

    const res = await request(app.getHttpServer()).get('/public/storefront/ghost').expect(200);
    expect(res.body).toEqual({ status: 'coming-soon', name: null });
  });

  it('404s for an unresolved subdomain', async () => {
    await request(app.getHttpServer()).get('/public/storefront/unknown').expect(404);
  });
});
