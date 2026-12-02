import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideState, provideStore } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Auth } from '../core/auth/auth';
import { FakeAuth } from '../core/auth/fake.auth';
import { authFeature } from '../core/auth/auth.state';
import { AuthEffects } from '../core/auth/auth.effects';
import { FakeVendorApi } from '../core/http/fake-vendor-api';
import { Vendor } from '../vendor/vendor';
import { HttpVendor } from '../vendor/http.vendor';
import { VendorEffects } from '../vendor/vendor.effects';
import { Storefront, StorefrontView } from '../storefront/storefront';
import { HttpStorefront } from '../storefront/http.storefront';
import { PhotoUploads } from '../storefront/photo-uploads';
import { FakePhotoUploads } from '../storefront/fake.photo-uploads';
import { storefrontFeature } from '../storefront/storefront.state';
import { STOREFRONT_RETRY, StorefrontEffects } from '../storefront/storefront.effects';
import { onboardingFeature } from './onboarding.state';
import { OnboardingEffects } from './onboarding.effects';
import { OnboardingFacade } from './onboarding.facade';
import { StoreOnboardingFacade } from './store.onboarding.facade';
import { OnboardingApiAnswers, onboardingContract } from './onboarding.contract';

const EMPTY: StorefrontView = {
  name: '',
  description: '',
  phone: '',
  imageReference: '',
  subdomain: null,
  published: false,
  cartePricesVisible: true,
};

class StoreOnboardingApiAnswers implements OnboardingApiAnswers {
  constructor(private readonly api: FakeVendorApi) {}

  failsTheRegistration(status: number): void {
    this.api.registration().fail(status);
  }

  acceptsTheRegistration(): void {
    this.api.registration().answer(null);
  }

  failsTheStorefront(status: number): void {
    this.api.storefront().fail(status);
  }

  answersTheStorefront(): void {
    this.api.storefront().answer(EMPTY);
  }
}

describe('Onboarding over the store and the api', () => {
  let api: FakeVendorApi;

  afterEach(() => api.verify());

  onboardingContract('the store', () => {
    const auth = new FakeAuth();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideStore(),
        provideState(authFeature),
        provideState(storefrontFeature),
        provideState(onboardingFeature),
        provideEffects(AuthEffects, VendorEffects, StorefrontEffects, OnboardingEffects),
        provideHttpClientTesting(),
        { provide: Auth, useValue: auth },
        { provide: Vendor, useClass: HttpVendor },
        { provide: Storefront, useClass: HttpStorefront },
        { provide: PhotoUploads, useClass: FakePhotoUploads },
        { provide: STOREFRONT_RETRY, useValue: { delayMs: 0, maxAttempts: 1 } },
        { provide: OnboardingFacade, useClass: StoreOnboardingFacade },
      ],
    });
    const onboarding = TestBed.inject(OnboardingFacade);
    api = new FakeVendorApi(TestBed.inject(HttpTestingController));
    auth.login();
    return { onboarding, api: new StoreOnboardingApiAnswers(api) };
  });
});
