import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { Calendars, Catalogues, InMemoryVendorLegalIdentities, InMemoryVendorSubdomains, PublishStorefrontHandler, StorefrontNotReadyToPublish, StorefrontPublication, Storefronts } from '@market-miam/market-days';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { TestPublishStorefront } from './test-data';

describe('Publish Storefront', () => {
  let store: InMemoryEventStore;
  let subdomains: InMemoryVendorSubdomains;
  let legalIdentities: InMemoryVendorLegalIdentities;
  let handler: PublishStorefrontHandler;

  beforeEach(() => {
    store = new InMemoryEventStore();
    subdomains = new InMemoryVendorSubdomains();
    legalIdentities = new InMemoryVendorLegalIdentities();
    const events = new VendorScopedEvents(store);
    handler = new PublishStorefrontHandler(new Storefronts(events), new Catalogues(events), new Calendars(events), legalIdentities, subdomains, new StorefrontPublication());
  });

  it('rejects publishing a storefront that is not ready', async () => {
    openStorefront();

    await expect(handler.execute(TestPublishStorefront.valid())).rejects.toThrow(StorefrontNotReadyToPublish);
  });

  it('rejects publishing a storefront without a cover photo', async () => {
    openStorefrontWithInformation();

    const failure = await handler.execute(TestPublishStorefront.valid()).catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(StorefrontNotReadyToPublish);
    expect((failure as StorefrontNotReadyToPublish).missing).toContain('cover');
    expect((failure as StorefrontNotReadyToPublish).missing).not.toContain('title');
  });

  it('rejects publishing a storefront with no items', async () => {
    openStorefrontWithCover();

    const failure = await handler.execute(TestPublishStorefront.valid()).catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(StorefrontNotReadyToPublish);
    expect((failure as StorefrontNotReadyToPublish).missing).toContain('catalogue');
    expect((failure as StorefrontNotReadyToPublish).missing).not.toContain('cover');
  });

  it('rejects publishing a storefront whose only item has been retired', async () => {
    openStorefrontWithCover();
    addItem();
    retireItem();
    addSchedule();

    const failure = await handler.execute(TestPublishStorefront.valid()).catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(StorefrontNotReadyToPublish);
    expect((failure as StorefrontNotReadyToPublish).missing).toContain('catalogue');
    expect((failure as StorefrontNotReadyToPublish).missing).not.toContain('schedule');
  });

  it('rejects publishing a storefront with no market schedule', async () => {
    openStorefrontWithCover();
    addItem();

    const failure = await handler.execute(TestPublishStorefront.valid()).catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(StorefrontNotReadyToPublish);
    expect((failure as StorefrontNotReadyToPublish).missing).toContain('schedule');
    expect((failure as StorefrontNotReadyToPublish).missing).not.toContain('catalogue');
  });

  it('rejects publishing a storefront with no assigned subdomain', async () => {
    openStorefrontWithCover();
    addItem();
    addSchedule();

    const failure = await handler.execute(TestPublishStorefront.valid()).catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(StorefrontNotReadyToPublish);
    expect((failure as StorefrontNotReadyToPublish).missing).toContain('url');
    expect((failure as StorefrontNotReadyToPublish).missing).not.toContain('schedule');
  });

  // ADR 0054: the mentions légales are part of the page, so no page goes live without them.
  it('rejects publishing a storefront whose vendor has not provided a legal identity', async () => {
    openStorefrontWithCover();
    addItem();
    addSchedule();
    assignSubdomain();

    const failure = await handler.execute(TestPublishStorefront.valid()).catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(StorefrontNotReadyToPublish);
    expect((failure as StorefrontNotReadyToPublish).missing).toEqual(['legal']);
  });

  it('publishes a storefront that meets every requirement', async () => {
    openStorefrontWithCover();
    addItem();
    addSchedule();
    assignSubdomain();
    provideLegalIdentity();

    await handler.execute(TestPublishStorefront.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ type: 'StorefrontPublished' }),
    ]);
  });

  it('publishes a storefront whose description is empty', async () => {
    openStorefrontWithCover({ description: '' });
    addItem();
    addSchedule();
    assignSubdomain();
    provideLegalIdentity();

    await handler.execute(TestPublishStorefront.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ type: 'StorefrontPublished' }),
    ]);
  });

  it('is idempotent, raising no new event when the storefront is already published', async () => {
    publishedStorefront();
    addItem();
    addSchedule();
    assignSubdomain();
    provideLegalIdentity();

    await handler.execute(TestPublishStorefront.valid());

    expect(store.newEvents()).toEqual([]);
  });

  function provideLegalIdentity() {
    legalIdentities.provide('vendor-id', 'franchise');
  }

  function assignSubdomain() {
    subdomains.assignTo('vendor-id');
  }

  function publishedStorefront() {
    store.seedWith('storefront-vendor-id', [
      { type: 'StorefrontOpened', payload: { vendorId: 'vendor-id' }, version: 1 },
      { type: 'StorefrontInformationEdited', payload: { name: 'Chez Demo', description: 'Cuisine maison', phone: '0102030405' }, version: 1 },
      { type: 'StorefrontCoverPhotoSet', payload: { imageReference: 'v1/cover' }, version: 1 },
      { type: 'StorefrontPublished', payload: {}, version: 1 },
    ], { vendorId: 'vendor-id' });
  }

  function addSchedule() {
    store.seedWith('calendar-vendor-id', [
      { type: 'MarketScheduleRegistered', payload: { scheduleId: 'sched-1', market: { id: 'market-1' } }, version: 1 },
    ], { vendorId: 'vendor-id' });
  }

  function addItem() {
    store.seedWith('catalogue-vendor-id', [
      { type: 'ItemAddedToCatalogue', payload: { itemId: 'item-1', name: 'Bœuf bourguignon', description: 'Mijoté', price: 1300 }, version: 1 },
    ], { vendorId: 'vendor-id' });
  }

  function retireItem() {
    store.seedWith('catalogue-vendor-id', [
      { type: 'ItemRetired', payload: { itemId: 'item-1' }, version: 1 },
    ], { vendorId: 'vendor-id' });
  }

  it('reports every unmet requirement', async () => {
    openStorefront();

    const failure = await handler.execute(TestPublishStorefront.valid()).catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(StorefrontNotReadyToPublish);
    expect((failure as StorefrontNotReadyToPublish).missing).toEqual(['title', 'cover', 'catalogue', 'schedule', 'url', 'legal']);
  });

  function openStorefront() {
    store.seedWith('storefront-vendor-id', [{ type: 'StorefrontOpened', payload: { vendorId: 'vendor-id' }, version: 1 }], { vendorId: 'vendor-id' });
  }

  function openStorefrontWithInformation(overrides: { name?: string; description?: string } = {}) {
    store.seedWith('storefront-vendor-id', [
      { type: 'StorefrontOpened', payload: { vendorId: 'vendor-id' }, version: 1 },
      {
        type: 'StorefrontInformationEdited',
        payload: { name: overrides.name ?? 'Chez Demo', description: overrides.description ?? 'Cuisine maison', phone: '0102030405' },
        version: 1,
      },
    ], { vendorId: 'vendor-id' });
  }

  function openStorefrontWithCover(overrides: { description?: string } = {}) {
    store.seedWith('storefront-vendor-id', [
      { type: 'StorefrontOpened', payload: { vendorId: 'vendor-id' }, version: 1 },
      { type: 'StorefrontInformationEdited', payload: { name: 'Chez Demo', description: overrides.description ?? 'Cuisine maison', phone: '0102030405' }, version: 1 },
      { type: 'StorefrontCoverPhotoSet', payload: { imageReference: 'v1/cover' }, version: 1 },
    ], { vendorId: 'vendor-id' });
  }
});
