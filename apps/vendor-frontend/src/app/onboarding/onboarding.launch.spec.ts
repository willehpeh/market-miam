import { onTestFinished } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { render, screen, fireEvent, waitFor } from '@testing-library/angular';
import { provideRouter, Router } from '@angular/router';
import { provideState, provideStore } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { App } from '../app';
import { appRoutes } from '../app.routes';
import { Auth } from '../core/auth/auth';
import { FakeAuth } from '../core/auth/fake.auth';
import { authFeature } from '../core/auth/auth.state';
import { AuthEffects } from '../core/auth/auth.effects';
import { AuthFacade } from '../core/auth/auth.facade';
import { StoreAuthFacade } from '../core/auth/store.auth.facade';
import { Vendor } from '../vendor/vendor';
import { HttpVendor } from '../vendor/http.vendor';
import { VendorEffects } from '../vendor/vendor.effects';
import { Storefront } from '../storefront/storefront';
import { HttpStorefront } from '../storefront/http.storefront';
import { PhotoUploads } from '../storefront/photo-uploads';
import { FakePhotoUploads } from '../storefront/fake.photo-uploads';
import { PhotoDownscale } from '../storefront/photo-downscale';
import { FakePhotoDownscale } from '../storefront/fake.photo-downscale';
import { storefrontFeature } from '../storefront/storefront.state';
import { StorefrontEffects, STOREFRONT_RETRY } from '../storefront/storefront.effects';
import { StorefrontFacade } from '../storefront/storefront.facade';
import { StoreStorefrontFacade } from '../storefront/store.storefront.facade';
import { Catalogue } from '../catalogue/catalogue';
import { HttpCatalogue } from '../catalogue/http.catalogue';
import { catalogueFeature } from '../catalogue/state/catalogue.state';
import { CatalogueEffects } from '../catalogue/state/catalogue.effects';
import { CatalogueFacade } from '../catalogue/catalogue.facade';
import { StoreCatalogueFacade } from '../catalogue/store.catalogue.facade';
import { MarketSchedules } from '../markets/market-schedules';
import { HttpMarketSchedules } from '../markets/http.market-schedules';
import { marketScheduleFeature } from '../markets/market-schedule.state';
import { MarketScheduleEffects } from '../markets/market-schedule.effects';
import { MarketScheduleFacade } from '../markets/market-schedule.facade';
import { StoreMarketScheduleFacade } from '../markets/store.market-schedule.facade';
import { MarketDays } from '../market-days/market-days';
import { HttpMarketDays } from '../market-days/http.market-days';
import { marketDayFeature } from '../market-days/store/market-day.state';
import { MarketDayEffects } from '../market-days/store/market-day.effects';
import { MarketDayFacade } from '../market-days/market-day.facade';
import { StoreMarketDayFacade } from '../market-days/store.market-day.facade';
import { onboardingFeature } from './onboarding.state';
import { OnboardingEffects, SAVED_REDIRECT_DELAY } from './onboarding.effects';
import { OnboardingFacade } from './onboarding.facade';
import { StoreOnboardingFacade } from './store.onboarding.facade';
import { provideLegalIdentity } from '../legal-identity/legal-identity.providers';
import { provideNotifications } from '../core/notifications/notifications.providers';
import { PaymentAccountFacade } from '../payment-account/payment-account.facade';
import { FakePaymentAccountFacade } from '../payment-account/fake.payment-account.facade';
import { OrdersFacade } from '../orders/orders.facade';
import { FakeOrdersFacade } from '../orders/fake.orders.facade';
import { Share } from '../core/share';
import { FakeShare } from '../core/fake.share';

const EMPTY = { name: '', description: '', phone: '', imageReference: '', subdomain: null };
const PHOTO_ONLY = { name: '', description: '', phone: '', imageReference: 'v1/storefronts/acme/cover-photo', subdomain: null };
const NAMED = { name: 'La Table de Margaux', description: 'Cuisine de marché', phone: '', imageReference: '', subdomain: null };

describe('Onboarding launch', () => {
  let httpCtrl: HttpTestingController;

  async function launch() {
    const view = await render(App, {
      providers: [
        provideRouter(appRoutes),
        { provide: PaymentAccountFacade, useClass: FakePaymentAccountFacade },
        { provide: OrdersFacade, useClass: FakeOrdersFacade },
        provideStore(),
        provideState(authFeature),
        provideState(storefrontFeature),
        provideState(catalogueFeature),
        provideState(marketScheduleFeature),
        provideState(marketDayFeature),
        provideState(onboardingFeature),
        provideEffects(AuthEffects, VendorEffects, StorefrontEffects, CatalogueEffects, MarketScheduleEffects, MarketDayEffects, OnboardingEffects),
        { provide: Auth, useClass: FakeAuth },
        { provide: Vendor, useClass: HttpVendor },
        { provide: Storefront, useClass: HttpStorefront },
        { provide: Catalogue, useClass: HttpCatalogue },
        { provide: MarketSchedules, useClass: HttpMarketSchedules },
        { provide: MarketDays, useClass: HttpMarketDays },
        { provide: PhotoUploads, useClass: FakePhotoUploads },
        { provide: PhotoDownscale, useClass: FakePhotoDownscale },
        { provide: Share, useClass: FakeShare },
        { provide: AuthFacade, useClass: StoreAuthFacade },
        { provide: StorefrontFacade, useClass: StoreStorefrontFacade },
        { provide: CatalogueFacade, useClass: StoreCatalogueFacade },
        { provide: MarketScheduleFacade, useClass: StoreMarketScheduleFacade },
        { provide: MarketDayFacade, useClass: StoreMarketDayFacade },
        { provide: OnboardingFacade, useClass: StoreOnboardingFacade },
        provideNotifications(),
        provideLegalIdentity(),
        provideHttpClientTesting(),
        { provide: STOREFRONT_RETRY, useValue: { delayMs: 0, maxAttempts: 1 } },
        { provide: SAVED_REDIRECT_DELAY, useValue: 0 },
      ],
    });
    const auth = TestBed.inject(Auth) as FakeAuth;
    const router = TestBed.inject(Router);
    httpCtrl = TestBed.inject(HttpTestingController);
    onTestFinished(() => httpCtrl.verify());
    await router.navigate(['/']);
    view.detectChanges();
    return { view, auth, router };
  }

  it('sends a vendor with an empty storefront to the dashboard, where the setup steps are', async () => {
    const { view, auth, router } = await launch();
    auth.login();

    httpCtrl.expectOne('/api/vendors').flush(null);
    httpCtrl.expectOne('/api/storefront').flush(EMPTY);
    await view.fixture.whenStable();

    expect(router.url).toBe('/dashboard');
    httpCtrl.expectOne('/api/catalogue').flush({ items: [] });
    httpCtrl.expectOne('/api/market-schedules').flush({ schedules: [] });
    httpCtrl.expectOne('/api/market-days/upcoming').flush({ marketDays: [] });
    httpCtrl.expectOne('/api/market-days/unrated').flush({ marketDays: [] });
    httpCtrl.expectOne('/api/legal-identity').flush(null, { status: 404, statusText: 'Not Found' });
  });

  it('sends a vendor who has named their storefront to the dashboard', async () => {
    const { view, auth, router } = await launch();
    auth.login();

    httpCtrl.expectOne('/api/vendors').flush(null);
    httpCtrl.expectOne('/api/storefront').flush(NAMED);
    await view.fixture.whenStable();

    expect(router.url).toBe('/dashboard');
    httpCtrl.expectOne('/api/catalogue').flush({ items: [] });
    httpCtrl.expectOne('/api/market-schedules').flush({ schedules: [] });
    httpCtrl.expectOne('/api/market-days/upcoming').flush({ marketDays: [] });
    httpCtrl.expectOne('/api/market-days/unrated').flush({ marketDays: [] });
    httpCtrl.expectOne('/api/legal-identity').flush(null, { status: 404, statusText: 'Not Found' });
  });

  // The steps card names what is still missing; a half-filled form does not.
  it('sends a vendor who has only added a photo to the dashboard', async () => {
    const { view, auth, router } = await launch();
    auth.login();

    httpCtrl.expectOne('/api/vendors').flush(null);
    httpCtrl.expectOne('/api/storefront').flush(PHOTO_ONLY);
    await view.fixture.whenStable();

    expect(router.url).toBe('/dashboard');
    httpCtrl.expectOne('/api/catalogue').flush({ items: [] });
    httpCtrl.expectOne('/api/market-schedules').flush({ schedules: [] });
    httpCtrl.expectOne('/api/market-days/upcoming').flush({ marketDays: [] });
    httpCtrl.expectOne('/api/market-days/unrated').flush({ marketDays: [] });
    httpCtrl.expectOne('/api/legal-identity').flush(null, { status: 404, statusText: 'Not Found' });
  });

  it('sends the vendor to the dashboard once they confirm their storefront', async () => {
    const { view, auth, router } = await launch();
    auth.login();

    httpCtrl.expectOne('/api/vendors').flush(null);
    httpCtrl.expectOne('/api/storefront').flush(EMPTY);
    await view.fixture.whenStable();
    expect(router.url).toBe('/onboarding');

    fireEvent.click(screen.getByRole('link', { name: /créer ma vitrine/i }));
    await view.fixture.whenStable();
    expect(router.url).toBe('/dashboard');
    httpCtrl.expectOne('/api/catalogue').flush({ items: [] });
    httpCtrl.expectOne('/api/market-schedules').flush({ schedules: [] });
    httpCtrl.expectOne('/api/market-days/upcoming').flush({ marketDays: [] });
    httpCtrl.expectOne('/api/market-days/unrated').flush({ marketDays: [] });
    httpCtrl.expectOne('/api/legal-identity').flush(null, { status: 404, statusText: 'Not Found' });
    await view.fixture.whenStable();

    fireEvent.click(screen.getByRole('link', { name: /informations de la vitrine/i }));
    await view.fixture.whenStable();
    expect(router.url).toBe('/dashboard/information');

    fireEvent.input(screen.getByLabelText(/nom du stand/i), { target: { value: 'La Table de Margaux' } });
    fireEvent.click(screen.getByRole('button', { name: /enregistrer/i }));
    httpCtrl.expectOne('/api/storefront').flush(null);

    await waitFor(() => expect(router.url).toBe('/dashboard'));
    // No second GETs: those loads are warm-only, so returning to the dashboard keeps what
    // the store already holds instead of re-reading a lagging projection.
    httpCtrl.expectNone('/api/catalogue');
    httpCtrl.expectNone('/api/market-schedules');
    httpCtrl.expectNone('/api/market-days/upcoming');
    httpCtrl.expectNone('/api/legal-identity');
    // The one exception, by design: the prompt asks again on every arrival. A market that
    // ended while the app sat open, or a bilan recorded on another phone, both change the
    // answer without any action here to patch the store with.
    httpCtrl.expectOne('/api/market-days/unrated').flush({ marketDays: [] });
  });

  it('surfaces the load error code and stays on the landing page', async () => {
    const { view, auth, router } = await launch();
    auth.login();

    httpCtrl.expectOne('/api/vendors').flush(null);
    httpCtrl.expectOne('/api/storefront').flush(null, { status: 500, statusText: 'Server Error' });
    view.detectChanges();

    expect(router.url).toBe('/');
    expect(screen.getByText(/code 500/i)).toBeVisible();
  });

  it('re-drives registration and load when the vendor retries', async () => {
    const { view, auth, router } = await launch();
    auth.login();
    httpCtrl.expectOne('/api/vendors').flush(null);
    httpCtrl.expectOne('/api/storefront').flush(null, { status: 500, statusText: 'Server Error' });
    view.detectChanges();

    fireEvent.click(screen.getByRole('button', { name: /réessayer/i }));

    httpCtrl.expectOne('/api/vendors').flush(null);
    httpCtrl.expectOne('/api/storefront').flush(EMPTY);
    await view.fixture.whenStable();

    expect(router.url).toBe('/onboarding');
  });
});
