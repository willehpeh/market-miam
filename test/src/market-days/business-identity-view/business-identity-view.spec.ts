import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, PollingSubscription } from '@market-miam/event-sourcing';
import { BusinessIdentityViewProjection, InMemoryBusinessIdentityViews, StorefrontInformationEdited, VendorLegalIdentityProvided } from '@market-miam/market-days';
import { legalIdentityProvided, vendorErased, vendorRegistered, vendorStream } from '../vendor-events';
import { storefrontInformationEdited, storefrontOpened, storefrontStream } from '../storefront-events';

describe('BusinessIdentityView', () => {
  let store: InMemoryEventStore;
  let views: InMemoryBusinessIdentityViews;
  let subscription: PollingSubscription;

  const given = (...history: DomainEvent[]): void =>
    store.seedWith(vendorStream('vendor-id'), history, { vendorId: 'vendor-id' });

  const givenTheStorefront = (...history: DomainEvent[]): void =>
    store.seedWith(storefrontStream('vendor-id'), history, { vendorId: 'vendor-id' });

  beforeEach(() => {
    store = new InMemoryEventStore();
    views = new InMemoryBusinessIdentityViews();
    subscription = new PollingSubscription(store, new BusinessIdentityViewProjection(views), new InMemoryCheckpoint('business-identity-view'));
    given(vendorRegistered('vendor-id', { registeredAt: '2026-09-01T08:00:00.000Z', email: 'marie@example.fr' }));
  });

  it('records when the business identity was first given', async () => {
    given(legalIdentityProvided('vendor-id', { providedAt: '2026-11-12T09:00:00.000Z' }));

    await subscription.poll();

    expect(await views.findByVendor('vendor-id')).toEqual({ changedAt: '2026-11-12T09:00:00.000Z' });
  });

  it.each<[string, Partial<VendorLegalIdentityProvided['payload']>]>([
    ['dénomination', { legalName: 'Chez Marie SARL' }],
    ['SIRET', { siret: '73282932000082', siren: '732829320' }],
    ['address', { address: '3 place du Marché, 92160 Antony' }],
    ['email', { contactEmail: 'bonjour@chez-marie.fr' }],
    ['phone', { phone: '06 98 76 54 32' }],
  ])('records the time of a change to the %s', async (_, change) => {
    given(
      legalIdentityProvided('vendor-id', { providedAt: '2026-11-12T09:00:00.000Z' }),
      legalIdentityProvided('vendor-id', { ...change, providedAt: '2026-12-13T10:00:00.000Z' }),
    );

    await subscription.poll();

    expect(await views.findByVendor('vendor-id')).toEqual({ changedAt: '2026-12-13T10:00:00.000Z' });
  });

  it.each<[string, Partial<VendorLegalIdentityProvided['payload']>]>([
    ['médiateur', { mediatorName: 'CM2C', mediatorUrl: 'https://www.cm2c.net' }],
    ['share capital', { shareCapital: '5000' }],
    ['greffe', { registryCity: 'Nanterre' }],
    ['VAT regime', { vatRegime: 'franchise', vatNumber: null }],
  ])('keeps the earlier time when a save changes only the %s', async (_, change) => {
    given(
      legalIdentityProvided('vendor-id', { providedAt: '2026-11-12T09:00:00.000Z' }),
      legalIdentityProvided('vendor-id', { ...change, providedAt: '2026-12-13T10:00:00.000Z' }),
    );

    await subscription.poll();

    expect(await views.findByVendor('vendor-id')).toEqual({ changedAt: '2026-11-12T09:00:00.000Z' });
  });

  it('records the time the storefront was renamed', async () => {
    given(legalIdentityProvided('vendor-id', { providedAt: '2026-11-12T09:00:00.000Z' }));
    givenTheStorefront(storefrontOpened(), storefrontInformationEdited({ name: 'Le Comptoir de Marie', editedAt: '2026-12-13T10:00:00.000Z' }));

    await subscription.poll();

    expect(await views.findByVendor('vendor-id')).toEqual({ changedAt: '2026-12-13T10:00:00.000Z' });
  });

  it.each<[string, Partial<StorefrontInformationEdited['payload']>]>([
    ['description', { description: 'Cuisine de saison' }],
    ['phone', { phone: '01 98 76 54 32' }],
  ])('keeps the earlier time when only the storefront’s %s changes', async (_, change) => {
    givenTheStorefront(storefrontOpened(), storefrontInformationEdited({ editedAt: '2026-11-10T09:00:00.000Z' }));
    given(legalIdentityProvided('vendor-id', { providedAt: '2026-11-12T09:00:00.000Z' }));
    givenTheStorefront(storefrontInformationEdited({ ...change, editedAt: '2026-12-13T10:00:00.000Z' }));

    await subscription.poll();

    expect(await views.findByVendor('vendor-id')).toEqual({ changedAt: '2026-11-12T09:00:00.000Z' });
  });

  it('records no time for a business identity given before times were recorded', async () => {
    given(legalIdentityProvided('vendor-id', { providedAt: undefined }));

    await subscription.poll();

    expect(await views.findByVendor('vendor-id')).toEqual({ changedAt: null });
  });

  it('records no time for a storefront named before times were recorded', async () => {
    givenTheStorefront(storefrontOpened(), storefrontInformationEdited({ editedAt: undefined }));

    await subscription.poll();

    expect(await views.findByVendor('vendor-id')).toEqual({ changedAt: null });
  });

  it('drops the business identity of an erased vendor', async () => {
    given(legalIdentityProvided('vendor-id', { providedAt: '2026-11-12T09:00:00.000Z' }), vendorErased());

    await subscription.poll();

    expect(await views.findByVendor('vendor-id')).toBeUndefined();
  });
});
