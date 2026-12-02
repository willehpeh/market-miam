import { onTestFinished } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideState, provideStore } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Auth } from '../core/auth/auth';
import { FakeAuth } from '../core/auth/fake.auth';
import { authFeature } from '../core/auth/auth.state';
import { AuthEffects } from '../core/auth/auth.effects';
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

const EMPTY: StorefrontView = {
  name: '',
  description: '',
  phone: '',
  imageReference: '',
  subdomain: null,
  published: false,
  cartePricesVisible: true,
};

const badGateway = { status: 502, statusText: 'Bad Gateway' };

const serverError = { status: 500, statusText: 'Server Error' };

describe('Onboarding', () => {
  let onboarding: OnboardingFacade;
  let httpCtrl: HttpTestingController;

  beforeEach(() => {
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
    onboarding = TestBed.inject(OnboardingFacade);
    httpCtrl = TestBed.inject(HttpTestingController);
    onTestFinished(() => httpCtrl.verify());
    auth.login();
  });

  it('reports the status of a registration that fails', () => {
    httpCtrl.expectOne('/api/vendors').flush(null, badGateway);

    expect(onboarding.errorCode()).toBe(502);
  });

  it('reports the status of a storefront that fails to load', () => {
    httpCtrl.expectOne('/api/vendors').flush(null);
    httpCtrl.expectOne('/api/storefront').flush(null, serverError);

    expect(onboarding.errorCode()).toBe(500);
  });

  it('reports no error once the storefront arrives', () => {
    httpCtrl.expectOne('/api/vendors').flush(null);
    httpCtrl.expectOne('/api/storefront').flush(EMPTY);

    expect(onboarding.errorCode()).toBeUndefined();
  });

  it('forgets the error as soon as the vendor retries', () => {
    httpCtrl.expectOne('/api/vendors').flush(null, badGateway);

    onboarding.retry();

    expect(onboarding.errorCode()).toBeUndefined();
    httpCtrl.expectOne('/api/vendors').flush(null);
    httpCtrl.expectOne('/api/storefront').flush(EMPTY);
  });
});
