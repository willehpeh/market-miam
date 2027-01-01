import { screen, waitFor, within } from '@testing-library/angular';
import { DashboardPageObject } from './dashboard.page-object';
import { FakeStorefrontFacade } from '../storefront/fake.storefront.facade';
import { StorefrontView } from '../storefront/storefront';
import { FakeCatalogueFacade } from '../catalogue/fake.catalogue.facade';
import { CatalogueItemView, VatRates } from '../catalogue/catalogue';
import { FakeMarketScheduleFacade } from '../markets/fake.market-schedule.facade';
import { MarketScheduleView } from '../markets/market-schedules';
import { FakeMarketDayFacade, marketDaysOf } from '../market-days/fake.market-day.facade';
import { testMarketDayView } from '../market-days/test-market-day-view.builder';
import { MarketDay } from '../market-days/market-day';
import { UnratedMarketDayView } from '../market-days/market-days';
import { UnratedMarketDay } from '../market-days/unrated-market-day';
import { FakeLegalIdentityFacade } from '../legal-identity/fake.legal-identity.facade';
import { LegalIdentityView } from '../legal-identity/legal-identity';
import { FakeShare } from '../core/fake.share';
import { FakePaymentAccountFacade } from '../payment-account/fake.payment-account.facade';
import { PaymentAccountView } from '../payment-account/payment-account';
import { FakeOrdersFacade } from '../orders/fake.orders.facade';
import { listedOrder } from '../orders/listed-order.builder';

const completeStorefront: StorefrontView = {
  name: 'Acme Bakery',
  description: 'Fresh bread daily',
  phone: '',
  imageReference: 'v42/storefronts/acme/cover-photo',
  subdomain: null,
  published: false,
  cartePricesVisible: true,
};

// A vendor who has filled nothing in.
const blankStorefront: StorefrontView = {
  name: '', description: '', phone: '', imageReference: '', subdomain: null, published: false, cartePricesVisible: true,
};

const aItem: CatalogueItemView = {
  itemId: 'item-1',
  name: 'Bœuf bourguignon',
  description: 'Mijoté maison',
  price: 1300,
  allergens: ['gluten', 'milk'],
  imageReference: 'v1/items/acme/item-1',
};

const aSchedule: MarketScheduleView = {
  scheduleId: 'schedule-1',
  marketId: 'market-1',
  market: { name: 'Marché de la Croix-Rousse', codePostal: '69004', town: 'Lyon' },
  startDate: '2026-07-15',
  days: [{ day: 'TUE', startTime: '08:00', endTime: '13:00' }],
  frequency: { weeks: 1 },
};

const anIdentity: LegalIdentityView = {
  siret: '73282932000074',
  legalName: 'Acme SARL',
  street: '1 rue du Pain',
  codePostal: '69004',
  town: 'Lyon',
  contactEmail: 'contact@acme.fr',
  phone: '04 78 00 00 00',
  vatRegime: 'assujetti',
  vatNumber: 'FR44732829320',
  mediatorName: null,
  mediatorUrl: null,
  legalForm: null,
  shareCapital: null,
  registryCity: null,
  legalRepresentative: null,
};

// The stores the setup steps read, for a test to deliver a vitrine through.
function fakeStores() {
  return {
    storefront: new FakeStorefrontFacade(),
    catalogue: new FakeCatalogueFacade(),
    markets: new FakeMarketScheduleFacade(),
    legalIdentity: new FakeLegalIdentityFacade(),
  };
}

type Feeds = ReturnType<typeof fakeStores> & { marketDays: FakeMarketDayFacade };

// Every setup step done, as the stores answer once the dashboard has asked: a vitrine with
// its name, photo and address, a dish, a market and the mentions légales.
function deliverReady(
  { storefront, catalogue, markets, legalIdentity }: ReturnType<typeof fakeStores>,
  overrides: Partial<StorefrontView> = {},
) {
  storefront.view.set({ ...completeStorefront, subdomain: 'acme', ...overrides });
  catalogue.with(aItem);
  markets.schedules.set([aSchedule]);
  legalIdentity.identity.set(anIdentity);
}

describe('Dashboard', () => {
  it('asks for the legal identity on arrival', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    await DashboardPageObject.render({ legalIdentity });

    expect(legalIdentity.loadCalled).toBe(true);
  });

  // The prompt is a card that would otherwise pop in above everything a moment late.
  it('waits for the legal identity before showing anything', async () => {
    const storefront = new FakeStorefrontFacade();
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await DashboardPageObject.render({ storefront, legalIdentity });
    legalIdentity.loading.set(true);
    storefront.view.set({ ...completeStorefront, subdomain: 'acme', published: true });
    page.detectChanges();

    expect(page.loadingStatus()).toBeInTheDocument();
  });

  // A vendor published before the mentions légales existed never saw the setup steps that
  // now ask for them.
  it('asks for the mentions légales on the published home while none are provided', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores, { published: true });
    page.detectChanges();
    stores.legalIdentity.identity.set(null);
    page.detectChanges();

    expect(page.completeLegalIdentityLink()).toHaveAttribute('href', '/dashboard/legal-identity');
  });

  // The setup steps ask already; a card above them would say it twice.
  it('leaves asking to the setup steps before publication', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores);
    page.detectChanges();
    stores.legalIdentity.identity.set(null);
    page.detectChanges();

    expect(page.queryCompleteLegalIdentityLink()).not.toBeInTheDocument();
  });

  it('leaves the mentions légales step to do until the vendor provides them', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores);
    page.detectChanges();
    stores.legalIdentity.identity.set(null);
    page.detectChanges();

    expect(page.legalIdentityStep()).toHaveAttribute('href', '/dashboard/legal-identity');
    expect(screen.getByText('Obligatoires pour publier votre vitrine.')).toBeInTheDocument();
    expect(page.progressBar()).toHaveAttribute('aria-valuenow', '3');
  });

  // The API refuses to publish without them (slice 9 of the plan), so the button waits too.
  it('keeps Publier disabled until the mentions légales are provided', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores);
    page.detectChanges();
    stores.legalIdentity.identity.set(null);
    page.detectChanges();

    expect(page.queryPublishButton()).not.toBeInTheDocument();
  });

  it('marks the mentions légales step done once provided', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores);
    page.detectChanges();

    expect(screen.getByText('Renseignées')).toBeInTheDocument();
    expect(page.progressBar()).toHaveAttribute('aria-valuenow', '4');
    expect(page.publishButton()).toBeInTheDocument();
  });

  // The published home while the vendor prepares to take orders: by default a vendor who
  // charges VAT, with no Stripe account and no VAT rates yet.
  async function preparingToTakeOrders({
    account = { canTakePayments: false, registration: 'not-started', awaitingDetails: false },
    vatRegime = 'assujetti',
    vatRates,
    paymentAccount = new FakePaymentAccountFacade(),
  }: { account?: PaymentAccountView; vatRegime?: LegalIdentityView['vatRegime']; vatRates?: VatRates; paymentAccount?: FakePaymentAccountFacade } = {}) {
    const stores = fakeStores();
    paymentAccount.answering(account);
    const page = await DashboardPageObject.render({ ...stores, paymentAccount });
    deliverReady(stores, { published: true });
    stores.legalIdentity.identity.set({ ...anIdentity, vatRegime });
    stores.catalogue.vatRates.set(vatRates);
    page.detectChanges();
    return page;
  }

  const someVatRates: VatRates = { usualVatBasisPoints: 550, dishVatBasisPoints: {} };

  it('shows the published home the VAT step of preparing to take orders, leading to the VAT rates', async () => {
    const page = await preparingToTakeOrders();

    expect(page.vatRatesStep()).toHaveAttribute('href', '/dashboard/vat-rates');
  });

  it('shows a vendor under the franchise en base the Stripe step of preparing to take orders, leading to connecting Stripe', async () => {
    const page = await preparingToTakeOrders({ vatRegime: 'franchise' });

    expect(page.connectStripeStep()).toHaveAttribute('href', '/dashboard/stripe');
  });

  it('shows a vendor who charges VAT the Stripe step before the VAT step', async () => {
    const page = await preparingToTakeOrders();

    expect(page.connectStripeStep().compareDocumentPosition(page.vatRatesStep())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it.each<[string, LegalIdentityView['vatRegime'], string]>([
    ['who charges VAT', 'assujetti', '3'],
    ['under the franchise en base', 'franchise', '2'],
  ])('counts the steps of preparing to take orders of a vendor %s', async (_, vatRegime, steps) => {
    const page = await preparingToTakeOrders({ vatRegime });

    expect(page.progressBar()).toHaveAttribute('aria-valuemax', steps);
  });

  it('shows Connecter Stripe in progress while the account awaits the vendor', async () => {
    const page = await preparingToTakeOrders({ account: { canTakePayments: false, registration: 'confirmed', awaitingDetails: true } });

    expect(page.connectStripeStep()).toHaveAccessibleDescription();
  });

  it('keeps Connecter Stripe’s way back to Stripe while it is in progress', async () => {
    const page = await preparingToTakeOrders({ account: { canTakePayments: false, registration: 'confirmed', awaitingDetails: true } });

    expect(page.connectStripeStep()).toHaveAttribute('href', '/dashboard/stripe');
  });

  it('leaves Connecter Stripe unticked while the account awaits the vendor', async () => {
    const page = await preparingToTakeOrders({ account: { canTakePayments: false, registration: 'confirmed', awaitingDetails: true } });

    expect(page.progressBar()).toHaveAttribute('aria-valuenow', '0');
  });

  it('ticks Connecter Stripe once nothing awaits the vendor', async () => {
    const page = await preparingToTakeOrders({ account: { canTakePayments: false, registration: 'confirmed', awaitingDetails: false } });

    expect(page.progressBar()).toHaveAttribute('aria-valuenow', '1');
  });

  it('shows Stripe’s checks in progress once nothing awaits the vendor', async () => {
    const page = await preparingToTakeOrders({ account: { canTakePayments: false, registration: 'confirmed', awaitingDetails: false } });

    expect(page.stripeChecksStep()).toHaveAccessibleDescription();
  });

  it('offers Ouvrir mon Stripe on Stripe’s checks while they are in progress', async () => {
    const page = await preparingToTakeOrders({ account: { canTakePayments: false, registration: 'confirmed', awaitingDetails: false } });

    expect(page.stripeChecksStep()).toContainElement(page.queryOpenStripeButton());
  });

  it('offers Ouvrir mon Stripe once the account can take payments', async () => {
    const page = await preparingToTakeOrders({
      account: { canTakePayments: true, registration: 'confirmed', awaitingDetails: false },
      vatRates: someVatRates,
    });

    expect(page.queryOpenStripeButton()).toBeInTheDocument();
  });

  it('offers no Ouvrir mon Stripe while the account awaits the vendor', async () => {
    const page = await preparingToTakeOrders({ account: { canTakePayments: false, registration: 'confirmed', awaitingDetails: true } });

    expect(page.queryOpenStripeButton()).not.toBeInTheDocument();
  });

  const takingPayments: PaymentAccountView = { canTakePayments: true, registration: 'confirmed', awaitingDetails: false };

  it('opens Stripe once the vendor taps Ouvrir mon Stripe', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    const page = await preparingToTakeOrders({ account: takingPayments, vatRates: someVatRates, paymentAccount });

    page.openStripe();

    expect(paymentAccount.openingStripe()).toBe(true);
  });

  it('shows the vendor it is on its way to Stripe', async () => {
    const page = await preparingToTakeOrders({ account: takingPayments, vatRates: someVatRates });

    page.openStripe();

    expect(page.queryOpeningStripe()).toBeInTheDocument();
  });

  it('says when Stripe could not be reached, beside Ouvrir mon Stripe', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.goUnreachable();
    const page = await preparingToTakeOrders({ account: takingPayments, vatRates: someVatRates, paymentAccount });

    page.openStripe();

    expect(page.queryAlert()).toBeInTheDocument();
  });

  it('asks Stripe again once the vendor retries', async () => {
    const paymentAccount = new FakePaymentAccountFacade();
    paymentAccount.goUnreachable();
    const page = await preparingToTakeOrders({ account: takingPayments, vatRates: someVatRates, paymentAccount });
    page.openStripe();
    paymentAccount.comeBack();

    page.retry();

    expect(page.queryAlert()).not.toBeInTheDocument();
    expect(page.queryOpeningStripe()).toBeInTheDocument();
  });

  it('offers the VAT rates from the home once the vendor has set them', async () => {
    const page = await preparingToTakeOrders({ account: takingPayments, vatRates: someVatRates });

    expect(page.queryVatRatesStep()).toBeInTheDocument();
  });

  it('offers no VAT rates from the home to a vendor under the franchise en base', async () => {
    const page = await preparingToTakeOrders({ account: takingPayments, vatRegime: 'franchise', vatRates: someVatRates });

    expect(page.queryVatRatesStep()).not.toBeInTheDocument();
  });

  it('ticks Stripe’s checks once the account can take payments', async () => {
    const page = await preparingToTakeOrders({ account: { canTakePayments: true, registration: 'confirmed', awaitingDetails: false } });

    expect(page.progressBar()).toHaveAttribute('aria-valuenow', '2');
  });

  it('drops preparing to take orders once every step is done', async () => {
    const page = await preparingToTakeOrders({
      account: { canTakePayments: true, registration: 'confirmed', awaitingDetails: false },
      vatRates: someVatRates,
    });

    expect(page.queryProgressBar()).not.toBeInTheDocument();
  });

  it('shows a vendor under the franchise en base no VAT step', async () => {
    const page = await preparingToTakeOrders({ vatRegime: 'franchise' });

    expect(page.queryVatRatesStep()).not.toBeInTheDocument();
  });

  it('ticks the VAT step of preparing to take orders once the rates are set', async () => {
    const page = await preparingToTakeOrders({ vatRates: someVatRates });

    expect(page.progressBar()).toHaveAttribute('aria-valuenow', '1');
  });

  it('stops asking once the mentions légales are provided', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores, { published: true });
    page.detectChanges();
    stores.legalIdentity.identity.set(anIdentity);
    page.detectChanges();

    expect(page.queryCompleteLegalIdentityLink()).not.toBeInTheDocument();
  });

  // Unknown is not missing: a failed load says nothing about the vendor.
  it('does not ask while the legal identity is unknown', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores, { published: true });
    page.detectChanges();

    expect(page.queryCompleteLegalIdentityLink()).not.toBeInTheDocument();
  });

  it('opens the mentions légales from the published home', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores, { published: true });
    page.detectChanges();

    expect(page.legalIdentityLink()).toHaveAttribute('href', '/dashboard/legal-identity');
  });

  it.each([
    ['the storefront', (feeds: Feeds) => {
      feeds.storefront.view.set(undefined);
      feeds.storefront.failed.set(true);
    }],
    ['the catalogue', (feeds: Feeds) => feeds.catalogue.failed.set(true)],
    ['the schedules', (feeds: Feeds) => feeds.markets.failed.set(true)],
    ['the market days', (feeds: Feeds) => feeds.marketDays.failed.set(true)],
  ])('says the dashboard could not be loaded when %s failed to arrive', async (_feed, fail) => {
    const feeds = { ...fakeStores(), marketDays: new FakeMarketDayFacade() };
    deliverReady(feeds, { published: true });
    fail(feeds);
    const page = await DashboardPageObject.render(feeds);

    expect(screen.getByText("Le tableau de bord n'a pas pu être chargé.")).toBeInTheDocument();
    expect(page.queryAnyLink()).not.toBeInTheDocument();
  });

  it('asks every feed again when the vendor retries', async () => {
    const feeds = { ...fakeStores(), marketDays: new FakeMarketDayFacade() };
    feeds.catalogue.failed.set(true);
    const page = await DashboardPageObject.render(feeds);
    feeds.storefront.loaded = feeds.catalogue.loaded = feeds.markets.loaded = feeds.marketDays.loaded = false;
    feeds.legalIdentity.loadCalled = false;
    feeds.marketDays.loadedUnrated = 0;

    page.retry();

    expect(feeds.storefront.loaded).toBe(true);
    expect(feeds.catalogue.loaded).toBe(true);
    expect(feeds.markets.loaded).toBe(true);
    expect(feeds.marketDays.loaded).toBe(true);
    expect(feeds.marketDays.loadedUnrated).toBe(1);
    expect(feeds.legalIdentity.loadCalled).toBe(true);
  });

  it('waits for the storefront to arrive before showing steps or the published home', async () => {
    const page = await DashboardPageObject.render();

    expect(page.loadingStatus()).toBeInTheDocument();
    expect(page.queryProgressBar()).not.toBeInTheDocument();
    expect(page.queryAnyLink()).not.toBeInTheDocument();
  });

  it('leaves every setup step to do for a vendor who has filled nothing in', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await DashboardPageObject.render({ storefront });
    storefront.view.set(blankStorefront);
    page.detectChanges();

    expect(page.storefrontStep()).toHaveAttribute('href', '/dashboard/information');
    expect(page.catalogueStep()).toHaveAttribute('href', '/dashboard/catalogue');
    expect(page.marketsStep()).toHaveAttribute('href', '/dashboard/markets');
    expect(page.progressBar()).toHaveAttribute('aria-valuenow', '0');
    expect(screen.getByText('Manquants : nom, photo · Optionnels : description, téléphone')).toBeInTheDocument();
  });

  it('marks the storefront step done once name and photo are set', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await DashboardPageObject.render({ storefront });
    storefront.view.set(completeStorefront);
    page.detectChanges();

    expect(screen.getByText('Renseignés : nom, description, photo · Optionnel : téléphone')).toBeInTheDocument();
    expect(page.storefrontStep()).toHaveAttribute('href', '/dashboard/information');
    expect(page.progressBar()).toHaveAttribute('aria-valuenow', '1');
    expect(page.catalogueStep()).toBeInTheDocument();
    expect(page.marketsStep()).toBeInTheDocument();
  });

  it('loads the catalogue on arrival', async () => {
    const catalogue = new FakeCatalogueFacade();
    await DashboardPageObject.render({ catalogue });
    expect(catalogue.loaded).toBe(true);
  });

  it('loads the schedules on arrival', async () => {
    const markets = new FakeMarketScheduleFacade();
    await DashboardPageObject.render({ markets });
    expect(markets.loaded).toBe(true);
  });

  // Warmed ahead of the gate, like the days above it: the prompt renders behind loaded(),
  // and loaded() waits on this very flag.
  it('asks for the unrated days on arrival, before the card that reads them', async () => {
    const marketDays = new FakeMarketDayFacade();
    await DashboardPageObject.render({ marketDays });

    expect(marketDays.loadedUnrated).toBe(1);
  });

  // The loop this pins: a load dispatched from inside loaded() flips loaded() false, which
  // destroys the card that dispatched it, which the response then re-creates — for ever,
  // since loadUnrated is deliberately ungated by freshness.
  it('asks once, however the loading flag turns over', async () => {
    const marketDays = new FakeMarketDayFacade();
    const page = await DashboardPageObject.render({ marketDays });
    marketDays.unratedLoading.set(true);
    page.detectChanges();
    marketDays.unratedLoading.set(false);
    page.detectChanges();

    expect(marketDays.loadedUnrated).toBe(1);
  });

  it('marks the markets step done and shows the count once schedules exist', async () => {
    const storefront = new FakeStorefrontFacade();
    const markets = new FakeMarketScheduleFacade();
    const page = await DashboardPageObject.render({ storefront, markets });
    storefront.view.set(blankStorefront);
    page.detectChanges();
    markets.schedules.set([aSchedule]);
    page.detectChanges();

    const step = page.marketsStep();
    expect(within(step).getByText('✓')).toBeInTheDocument();
    expect(within(step).getByText('1 marché ajouté')).toBeInTheDocument();
    expect(page.progressBar()).toHaveAttribute('aria-valuenow', '1');
  });

  it('pluralises the market count', async () => {
    const storefront = new FakeStorefrontFacade();
    const markets = new FakeMarketScheduleFacade();
    const page = await DashboardPageObject.render({ storefront, markets });
    storefront.view.set(blankStorefront);
    page.detectChanges();
    markets.schedules.set([aSchedule, { ...aSchedule, scheduleId: 'schedule-2' }]);
    page.detectChanges();

    const step = page.marketsStep();
    expect(within(step).getByText('2 marchés ajoutés')).toBeInTheDocument();
  });

  it('marks the catalogue step done and shows the item count once items exist', async () => {
    const storefront = new FakeStorefrontFacade();
    const catalogue = new FakeCatalogueFacade();
    const page = await DashboardPageObject.render({ storefront, catalogue });
    storefront.view.set(blankStorefront);
    page.detectChanges();
    catalogue.with(aItem);
    page.detectChanges();

    const step = page.catalogueStep();
    expect(within(step).getByText('✓')).toBeInTheDocument();
    expect(within(step).getByText('1 plat ajouté')).toBeInTheDocument();
    expect(page.progressBar()).toHaveAttribute('aria-valuenow', '1');
  });

  it('pluralises the item count', async () => {
    const storefront = new FakeStorefrontFacade();
    const catalogue = new FakeCatalogueFacade();
    const page = await DashboardPageObject.render({ storefront, catalogue });
    storefront.view.set(blankStorefront);
    page.detectChanges();
    catalogue.with(aItem, { ...aItem, itemId: 'item-2' });
    page.detectChanges();

    const step = page.catalogueStep();
    expect(within(step).getByText('2 plats ajoutés')).toBeInTheDocument();
  });

  it('leaves the catalogue step to do while it has no items', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await DashboardPageObject.render({ storefront });
    storefront.view.set(blankStorefront);
    page.detectChanges();

    const step = page.catalogueStep();
    expect(within(step).queryByText('✓')).not.toBeInTheDocument();
  });

  it('keeps the storefront step to do while the cover photo is missing', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await DashboardPageObject.render({ storefront });
    storefront.view.set({ ...completeStorefront, imageReference: '' });
    page.detectChanges();

    expect(page.storefrontStep()).toHaveAttribute('href', '/dashboard/information');
    expect(page.progressBar()).toHaveAttribute('aria-valuenow', '0');
    expect(screen.getByText('Renseignés : nom, description · Manquant : photo · Optionnel : téléphone')).toBeInTheDocument();
  });

  it('offers publication even when the optional description and phone are empty', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores, { description: '', phone: '' });
    page.detectChanges();

    expect(page.publishButton()).toBeInTheDocument();
    expect(screen.getByText('Renseignés : nom, photo · Optionnels : description, téléphone')).toBeInTheDocument();
  });

  it('shows the storefront URL as a link once the vitrine is ready', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores);
    page.detectChanges();

    expect(screen.getByText(/sera publiée à/i)).toBeInTheDocument();
    const link = page.storefrontLink('acme.marketmiam.fr');
    expect(link).toHaveAttribute('href', 'https://acme.marketmiam.fr');
  });

  it('publishes the storefront when Publier is clicked', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores);
    page.detectChanges();

    page.publish();

    expect(stores.storefront.publishCalled).toBe(true);
  });

  it('disables the button and shows progress while publishing', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores);
    page.detectChanges();
    stores.storefront.publishing.set(true);
    page.detectChanges();

    expect(page.publishingButton()).toBeDisabled();
  });

  it('drops the setup steps once the vitrine is published', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores, { published: true });
    page.detectChanges();

    expect(screen.queryByRole('link', { name: /composez votre catalogue/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/terminez votre installation/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/votre vitrine est prête/i)).not.toBeInTheDocument();
    expect(page.queryPublishButton()).not.toBeInTheDocument();
    expect(screen.getByText('Votre vitrine')).toBeInTheDocument();
  });

  it('offers the live storefront to the share sheet', async () => {
    const stores = fakeStores();
    const sharing = new FakeShare();
    const page = await DashboardPageObject.render({ ...stores, sharing });
    deliverReady(stores, { published: true });
    page.detectChanges();

    page.share();

    await waitFor(() => expect(sharing.offered).toEqual({ title: 'Acme Bakery', url: 'https://acme.marketmiam.fr' }));
    expect(screen.queryByText('Lien copié')).not.toBeInTheDocument();
  });

  it('confirms the copy, then returns to Partager, where there is no share sheet', async () => {
    const stores = fakeStores();
    const sharing = new FakeShare();
    const page = await DashboardPageObject.render({ ...stores, sharing });
    deliverReady(stores, { published: true });
    page.detectChanges();
    sharing.outcome = 'copied';

    page.share();

    await waitFor(() => expect(screen.getByText('Lien copié')).toBeInTheDocument());
    await waitFor(() => expect(page.shareButton()).toBeInTheDocument());
  });

  // Each copy is its own receipt. The reset used to be a bare timer per tap, so a second
  // copy inherited the first one's deadline: tap again and the confirmation vanished half
  // a second later, exactly when a vendor is tapping because they doubt it worked.
  it('gives a second copy its own full confirmation window', async () => {
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    const stores = fakeStores();
    const sharing = new FakeShare();
    const page = await DashboardPageObject.render({ ...stores, sharing, copiedNoticeDelay: 300 });
    deliverReady(stores, { published: true });
    page.detectChanges();
    sharing.outcome = 'copied';

    page.share();
    await waitFor(() => expect(screen.getByText('Lien copié')).toBeInTheDocument());

    await sleep(180);
    page.shareAgain();
    await waitFor(() => expect(screen.getByText('Lien copié')).toBeInTheDocument());

    // ~380ms after the first tap, ~200ms after the second: the first tap's deadline has
    // passed and must not take the second tap's receipt with it.
    await sleep(200);
    page.detectChanges();
    expect(screen.getByText('Lien copié')).toBeInTheDocument();

    await waitFor(() => expect(screen.queryByText('Lien copié')).not.toBeInTheDocument());
    expect(page.shareButton()).toBeInTheDocument();
  });

  it('says nothing when the vendor backs out of the share sheet', async () => {
    const stores = fakeStores();
    const sharing = new FakeShare();
    const page = await DashboardPageObject.render({ ...stores, sharing });
    deliverReady(stores, { published: true });
    page.detectChanges();
    sharing.outcome = null;

    page.share();

    await waitFor(() => expect(sharing.offered).not.toBeNull());
    expect(screen.queryByText('Lien copié')).not.toBeInTheDocument();
  });

  it('offers the storefront as online once published', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores, { published: true });
    page.detectChanges();

    expect(screen.getByText('Votre vitrine')).toBeInTheDocument();
    expect(page.editStorefrontLink()).toHaveAttribute('href', '/dashboard/information');
  });

  it('opens the catalogue and the markets straight from the published home', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores, { published: true });
    page.detectChanges();

    expect(page.catalogueLink()).toHaveAttribute('href', '/dashboard/catalogue');
    expect(page.marketsLink()).toHaveAttribute('href', '/dashboard/markets');
  });

  it('leads to the QR code from the published home', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores, { published: true });
    page.detectChanges();

    expect(page.qrCodeLink()).toHaveAttribute('href', '/dashboard/qr-code');
  });

  it('keeps the QR code off the setup home, where there is nothing to scan yet', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await DashboardPageObject.render({ storefront });
    storefront.view.set(blankStorefront);
    page.detectChanges();

    expect(page.queryQrCodeLink()).not.toBeInTheDocument();
  });

  it('links to the live storefront once published', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores, { published: true });
    page.detectChanges();

    const link = page.storefrontLink('acme.marketmiam.fr');
    expect(link).toHaveAttribute('href', 'https://acme.marketmiam.fr');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('shows an error when publishing fails', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores);
    page.detectChanges();
    stores.storefront.publishError.set(true);
    page.detectChanges();

    expect(screen.getByText(/la publication a échoué/i)).toBeInTheDocument();
  });

  it('puts the next menu at the top of the published home', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores, { published: true });
    page.detectChanges();

    expect(page.nextMarketHeading()).toBeInTheDocument();
  });

  // Sibling cards, so none of them is the page. Without a heading of its own the document
  // has two competing h1s and no name.
  it('gives the page one top-level heading, not one per card', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores, { published: true });
    page.detectChanges();

    expect(page.topLevelHeadings().map((heading) => heading.textContent))
      .toEqual(['Tableau de bord']);
  });

  it('keeps the next menu off the setup home, where there is no audience yet', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await DashboardPageObject.render({ storefront });
    storefront.view.set(blankStorefront);
    page.detectChanges();

    expect(page.queryNextMarketHeading()).not.toBeInTheDocument();
  });

  // The card's empty state is a warning. Painting it before the days land would be a false
  // alarm, so the whole dashboard waits rather than the card flashing. Days already in the
  // store get the same treatment: a refetch means they may be stale, so the spinner wins.
  it('waits for the market days before showing anything, even days it already has', async () => {
    const storefront = new FakeStorefrontFacade();
    const marketDays = new FakeMarketDayFacade();
    const page = await DashboardPageObject.render({ storefront, marketDays });
    marketDays.loading.set(true);
    marketDays.days.set([new MarketDay(testMarketDayView())]);
    storefront.view.set({ ...completeStorefront, subdomain: 'acme', published: true });
    page.detectChanges();

    expect(page.loadingStatus()).toBeInTheDocument();
    expect(screen.queryByText(/croix-rousse/i)).not.toBeInTheDocument();
  });

  it('explains the URL is pending and offers no button when no subdomain is assigned', async () => {
    const stores = fakeStores();
    const page = await DashboardPageObject.render(stores);
    deliverReady(stores, { subdomain: null });
    page.detectChanges();

    expect(screen.getByText(/en cours d.attribution/i)).toBeInTheDocument();
    expect(page.queryPublishButton()).not.toBeInTheDocument();
  });

  // The published home over these market days, every setup step done.
  async function publishedHome(
    marketDays: FakeMarketDayFacade = new FakeMarketDayFacade(),
    { paymentAccount, orders }: { paymentAccount?: FakePaymentAccountFacade; orders?: FakeOrdersFacade } = {},
  ) {
    const stores = fakeStores();
    const page = await DashboardPageObject.render({ ...stores, marketDays, paymentAccount, orders });
    deliverReady(stores, { published: true });
    page.detectChanges();
    return page;
  }

  it('asks for the storefront on arrival', async () => {
    const storefront = new FakeStorefrontFacade();
    await DashboardPageObject.render({ storefront });

    expect(storefront.loaded).toBe(true);
  });

  it('loads the market days on arrival', async () => {
    const marketDays = new FakeMarketDayFacade();
    await DashboardPageObject.render({ marketDays });

    expect(marketDays.loaded).toBe(true);
  });

  describe('the market-day cards', () => {
    const day = testMarketDayView;

    it('names the next market day, with the hours a vendor plans quantities around', async () => {
      const page = await publishedHome(marketDaysOf(day()));

      expect(page.nextMarketHeading()).toBeTruthy();
      expect(screen.getByText(/samedi 15 août/i)).toBeTruthy();
      expect(screen.getByText(/Marché de la Croix-Rousse/)).toBeTruthy();
      expect(screen.getByText('8h – 13h')).toBeTruthy();
    });

    it('counts the items once the day has a menu', async () => {
      const page = await publishedHome(marketDaysOf(day({ itemIds: ['item-1', 'item-2', 'item-3'] })));

      expect(screen.getByText('3 plats au menu')).toBeTruthy();
      expect(page.editMenuLink()).toBeTruthy();
    });

    it('counts a single item in the singular', async () => {
      await publishedHome(marketDaysOf(day({ itemIds: ['item-1'] })));

      expect(screen.getByText('1 plat au menu')).toBeTruthy();
    });

    // Without this the card looks identical whether the vendor has not planned the day yet or
    // planned it and cleared it — and both are legal.
    it('says outright when the day carries no items', async () => {
      const page = await publishedHome(marketDaysOf(day()));

      expect(screen.getByText('Aucun plat au menu')).toBeTruthy();
      expect(page.planMenuLink()).toBeTruthy();
    });

    // A day the vendor has declared themselves away from cannot carry a menu — the query
    // suppresses it — so offering to plan one would be a save that renders nowhere.
    it('skips a day the vendor is absent for', async () => {
      await publishedHome(
        marketDaysOf(day({ absent: true }), day({ marketId: 'market-2', date: '2026-08-22', day: 'SAT' })),
      );

      expect(screen.getByText(/samedi 22 août/i)).toBeTruthy();
    });

    // The horizon is named because the endpoint sees 56 days: a vendor on a longer cadence
    // has a market this card cannot know about, and "aucun marché" alone would be a lie.
    it('warns when no market day is in reach', async () => {
      await publishedHome(marketDaysOf());

      expect(screen.getByText(/aucun marché dans les 8 prochaines semaines/i)).toBeTruthy();
    });

    it('opens the day it names', async () => {
      const page = await publishedHome(marketDaysOf(day()));

      expect(page.menuLink().getAttribute('href')).toBe('/dashboard/market/market-1/2026-08-15/menu');
    });

    // The card is the switch (decisions 27, 41, 43): once the day is today and carries a
    // menu, the doorway leads to the live screen, not the planner — from midnight, so the
    // 6h sold-out case stays reachable.
    it('opens the live screen once the day is today and has a menu', async () => {
      const page = await publishedHome(marketDaysOf(day({ phase: 'due', itemIds: ['item-1'] })));

      expect(page.followMarketLink().getAttribute('href')).toBe('/dashboard/market/market-1/2026-08-15/live');
    });

    it('counts the new orders on today’s market while it can take them', async () => {
      const paymentAccount = new FakePaymentAccountFacade();
      paymentAccount.answering({ canTakePayments: true, registration: 'confirmed', awaitingDetails: false });
      const orders = new FakeOrdersFacade();
      orders.with('market-1', [listedOrder({ number: 1 }), listedOrder({ number: 2 })]);
      orders.load('market-1');

      const page = await publishedHome(marketDaysOf(day({ phase: 'trading', itemIds: ['item-1'] })), { paymentAccount, orders });

      expect(page.followMarketLink()).toHaveTextContent(/2/);
    });

    it('counts today’s new orders on today’s card alone, not on the same market’s next day', async () => {
      const paymentAccount = new FakePaymentAccountFacade();
      paymentAccount.answering({ canTakePayments: true, registration: 'confirmed', awaitingDetails: false });
      const orders = new FakeOrdersFacade();
      orders.with('market-1', [listedOrder({ number: 1 }), listedOrder({ number: 2 })]);
      orders.load('market-1');

      const page = await publishedHome(
        marketDaysOf(day({ phase: 'trading', itemIds: ['item-1'] }), day({ date: '2026-08-22', day: 'SAT' })),
        { paymentAccount, orders },
      );

      expect(page.followMarketLink()).toHaveTextContent(/2/);
      expect(page.planMenuLink()).not.toHaveTextContent(/2/);
    });

    // The flip is caused by planning, not by the clock — an unplanned today still opens
    // the editor, whose neutral prompt is what a vendor who forgot needs.
    it('keeps offering the planner while today has no menu', async () => {
      const page = await publishedHome(marketDaysOf(day({ phase: 'due' })));

      expect(page.planMenuLink().getAttribute('href')).toBe('/dashboard/market/market-1/2026-08-15/menu');
    });

    it('offers nothing to plan when there is no market day', async () => {
      const page = await publishedHome(marketDaysOf());

      expect(page.queryMenuLink()).toBeNull();
    });

    // Decision 55: the vendor who wakes ill opens the app to the dashboard and wants to say
    // so — not to navigate through a button reading *Planifier le menu* to find it.
    it('offers the call-off on a today, planned or not', async () => {
      const marketDays = marketDaysOf(day({ phase: 'due' }));
      const page = await publishedHome(marketDays);

      page.callOff();

      expect(marketDays.closures).toEqual([{ marketId: 'market-1', date: '2026-08-15', closed: true }]);
    });

    it('keeps the call-off off a day that is not today', async () => {
      const page = await publishedHome(marketDaysOf(day({ itemIds: ['item-1'] })));

      expect(page.queryCallOffButton()).toBeNull();
    });

    // Decision 76: two cards, because they answer different questions — today is a market to
    // run, the next one a market to plan. One card could only ever be one of them.
    it('names today and the market after it, in that order', async () => {
      const page = await publishedHome(marketDaysOf(day({ phase: 'due' }), day({ date: '2026-08-16', day: 'SUN' })));

      expect(page.marketDayHeadings().map(heading => heading.textContent?.trim()))
        .toEqual(["Aujourd'hui", 'Prochain marché']);
      expect(screen.getByText(/samedi 15 août/i)).toBeTruthy();
      expect(screen.getByText(/dimanche 16 août/i)).toBeTruthy();
    });

    it('gives each of today\'s markets its card, ahead of the market after them', async () => {
      const evening = { name: 'Marché du soir', town: 'Lyon', codePostal: '69001' };
      const page = await publishedHome(marketDaysOf(
        day({ phase: 'due' }),
        day({ marketId: 'market-2', phase: 'due', market: evening }),
        day({ date: '2026-08-16', day: 'SUN' }),
      ));

      expect(page.marketDayHeadings().map(heading => heading.textContent?.trim()))
        .toEqual(["Aujourd'hui", "Aujourd'hui", 'Prochain marché']);
      expect(screen.getByText('Marché du soir')).toBeTruthy();
    });

    // The bug decision 76 was written for: a closed today held the only card in the app that
    // opens a menu, so the vendor who called off Saturday morning could not plan Sunday until
    // Saturday's hours ran out.
    it('still opens the following market when today is closed', async () => {
      const page = await publishedHome(
        marketDaysOf(day({ phase: 'due', closed: true }), day({ date: '2026-08-16', day: 'SUN' })),
      );

      expect(screen.getByText('Stand fermé')).toBeTruthy();
      expect(page.planMenuLink().getAttribute('href')).toBe('/dashboard/market/market-1/2026-08-16/menu');
    });

    // A vendor at their last booked market sees the day they are standing in, and nothing is
    // owed about a next market the schedule does not have.
    it('shows today alone when nothing follows it', async () => {
      const page = await publishedHome(marketDaysOf(day({ phase: 'trading' })));

      expect(page.marketDayHeadings().map(heading => heading.textContent?.trim())).toEqual(["Aujourd'hui"]);
    });

    // Decision 51: closed is read before items, or a closed menu-less day still reads
    // *Planifier le menu* and leads to a save decision 29 refuses.
    it('shows the closed state ahead of whatever the menu says', async () => {
      const page = await publishedHome(marketDaysOf(day({ phase: 'due', closed: true })));

      expect(screen.getByText('Stand fermé')).toBeTruthy();
      expect(page.reopenStandButton()).toBeTruthy();
      expect(page.queryPlanOrFollowLink()).toBeNull();
      expect(page.queryCallOffButton()).toBeNull();
    });

    it('reopens a closed today', async () => {
      const marketDays = marketDaysOf(day({ phase: 'due', closed: true }));
      const page = await publishedHome(marketDays);

      page.reopenStand();

      expect(marketDays.closures).toEqual([{ marketId: 'market-1', date: '2026-08-15', closed: false }]);
    });
  });

  describe('the bilan prompt', () => {
    const saturday: UnratedMarketDayView = {
      marketId: 'market-1',
      date: '2026-08-15',
      day: 'SAT',
      marketName: 'Marché de la Croix-Rousse',
    };

    function judging(...days: UnratedMarketDayView[]): FakeMarketDayFacade {
      const marketDays = new FakeMarketDayFacade();
      marketDays.unrated.set(days.map((unrated) => new UnratedMarketDay(unrated)));
      return marketDays;
    }

    // A nudge with nothing to nudge about is not a card — the dashboard is sparse enough
    // that an empty *rien à juger* tile would be the loudest thing on it.
    it('says nothing when every market has been judged', async () => {
      const page = await publishedHome(judging());

      expect(page.queryBilanHeading()).toBeNull();
    });

    // Decision 65: the upcoming list drops a day at endTime, so this is the only door back
    // to a market that finished — and it links at the bilan, not at the live screen.
    it('names the market to judge and links at its bilan', async () => {
      const page = await publishedHome(judging(saturday));

      expect(page.bilanHeading()).toBeTruthy();
      expect(screen.getByText(/samedi 15 août/i)).toBeTruthy();
      expect(screen.getByText('Marché de la Croix-Rousse')).toBeTruthy();
      expect(page.bilanLinks()[0].getAttribute('href')).toBe('/dashboard/market/market-1/2026-08-15/bilan');
    });

    // One day, not a list (decision 65): a backlog turns a nudge into the cross-month
    // retrospective this slice defers. The query answers oldest first, so this is the one
    // about to fall out of the seven-day window.
    it('asks about one market at a time, the oldest first', async () => {
      const page = await publishedHome(judging(saturday, { ...saturday, date: '2026-08-16', day: 'SUN' }));

      expect(page.bilanLinks()).toHaveLength(1);
      expect(screen.getByText(/samedi 15 août/i)).toBeTruthy();
    });
  });
});
