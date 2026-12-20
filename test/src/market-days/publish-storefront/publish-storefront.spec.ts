import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { Calendars, Catalogues, InMemorySubdomainRegistry, PublishStorefrontHandler, RecordedVendorLegalIdentities, StorefrontNotReadyToPublish, StorefrontPublication, Storefronts, Vendors } from '@market-miam/market-days';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { TestPublishStorefront } from './test-data';

describe('Publish Storefront', () => {
  let store: InMemoryEventStore;
  let registry: InMemorySubdomainRegistry;
  let handler: PublishStorefrontHandler;

  beforeEach(() => {
    store = new InMemoryEventStore();
    registry = new InMemorySubdomainRegistry();
    const events = new VendorScopedEvents(store);
    handler = new PublishStorefrontHandler(new Storefronts(events), new Catalogues(events), new Calendars(events), new RecordedVendorLegalIdentities(new Vendors(events)), registry, new StorefrontPublication());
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
    await assignSubdomain();
    registerVendor();

    const failure = await handler.execute(TestPublishStorefront.valid()).catch((e: unknown) => e);

    expect(failure).toBeInstanceOf(StorefrontNotReadyToPublish);
    expect((failure as StorefrontNotReadyToPublish).missing).toEqual(['legal']);
  });

  it('publishes a storefront that meets every requirement', async () => {
    openStorefrontWithCover();
    addItem();
    addSchedule();
    await assignSubdomain();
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
    await assignSubdomain();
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
    await assignSubdomain();
    provideLegalIdentity();

    await handler.execute(TestPublishStorefront.valid());

    expect(store.newEvents()).toEqual([]);
  });

  function registerVendor() {
    store.seedWith('vendor-vendor-id', [
      { type: 'VendorRegistered', payload: { vendorId: 'vendor-id', registeredAt: '2026-09-01T08:00:00.000Z', email: 'demo@example.fr' }, version: 1 },
    ], { vendorId: 'vendor-id' });
  }

  function provideLegalIdentity() {
    registerVendor();
    store.seedWith('vendor-vendor-id', [
      {
        type: 'VendorLegalIdentityProvided',
        payload: {
          vendorId: 'vendor-id',
          siret: '73282932000074',
          legalName: 'Marie Dupont',
          street: '12 rue des Halles',
          codePostal: '92330',
          town: 'Sceaux',
          contactEmail: 'contact@chez-demo.fr',
          phone: '0102030405',
          vatRegime: 'franchise',
          siren: '732829320',
          vatNumber: null,
          mediatorName: null,
          mediatorUrl: null,
          legalForm: null,
          shareCapital: null,
          registryCity: null,
          legalRepresentative: null,
        },
        version: 1,
      },
    ], { vendorId: 'vendor-id' });
  }

  function assignSubdomain() {
    return registry.register('chez-demo', 'vendor-id');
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
