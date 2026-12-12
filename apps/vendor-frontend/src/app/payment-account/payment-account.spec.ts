import { onTestFinished, vi } from 'vitest';
import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideStore } from '@ngrx/store';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { paymentAccountContract, somePrefill } from './payment-account.contract';
import { PaymentAccountFacade } from './payment-account.facade';
import { providePaymentAccount } from './payment-account.providers';
import { ExternalNavigation } from '../core/external-navigation';
import { FakeExternalNavigation } from '../core/fake.external-navigation';

paymentAccountContract('the store', () => {
  TestBed.configureTestingModule({ providers: [provideStore(), providePaymentAccount(), provideHttpClientTesting()] });
  const paymentAccount = TestBed.inject(PaymentAccountFacade);
  const api = TestBed.inject(HttpTestingController);
  return {
    paymentAccount,
    loadAnswered: (answer) => {
      paymentAccount.load();
      api.expectOne('/api/payment-account').flush(answer);
    },
    continueUnanswered: () => {
      paymentAccount.continueOnStripe();
      api.expectOne('/api/payment-account/onboarding-link').flush(null, { status: 502, statusText: 'Bad Gateway' });
    },
    connectUnanswered: () => {
      paymentAccount.connect(somePrefill);
      api.expectOne({ method: 'POST', url: 'https://api.stripe.com/v2/core/account_tokens' }).error(new ProgressEvent('error'));
    },
  };
});

class FakeErrorHandler implements ErrorHandler {
  readonly reported: unknown[] = [];

  handleError(error: unknown): void {
    this.reported.push(error);
  }
}

describe('The store payment account', () => {
  it('reports no error when the api cannot say', () => {
    const errors = new FakeErrorHandler();
    TestBed.configureTestingModule({
      providers: [provideStore(), providePaymentAccount(), provideHttpClientTesting(), { provide: ErrorHandler, useValue: errors }],
    });
    const paymentAccount = TestBed.inject(PaymentAccountFacade);

    paymentAccount.load();
    TestBed.inject(HttpTestingController).expectOne('/api/payment-account').flush(null, { status: 404, statusText: 'Not Found' });

    expect(errors.reported).toEqual([]);
  });
});

describe('Continuing on Stripe', () => {
  it('sends the vendor to the onboarding link the api makes', () => {
    const navigation = new FakeExternalNavigation();
    TestBed.configureTestingModule({
      providers: [provideStore(), providePaymentAccount(), provideHttpClientTesting(), { provide: ExternalNavigation, useValue: navigation }],
    });
    const paymentAccount = TestBed.inject(PaymentAccountFacade);

    paymentAccount.continueOnStripe();
    TestBed.inject(HttpTestingController)
      .expectOne({ method: 'POST', url: '/api/payment-account/onboarding-link' })
      .flush({ url: 'https://connect.stripe.com/setup/e/acct_1/onboarding' });

    expect(navigation.visited).toBe('https://connect.stripe.com/setup/e/acct_1/onboarding');
  });
});

describe('Connecting to Stripe', () => {
  const ACCOUNT_TOKENS = 'https://api.stripe.com/v2/core/account_tokens';
  let paymentAccount: PaymentAccountFacade;
  let api: HttpTestingController;
  let navigation: FakeExternalNavigation;

  beforeEach(() => {
    navigation = new FakeExternalNavigation();
    TestBed.configureTestingModule({
      providers: [provideStore(), providePaymentAccount(), provideHttpClientTesting(), { provide: ExternalNavigation, useValue: navigation }],
    });
    paymentAccount = TestBed.inject(PaymentAccountFacade);
    api = TestBed.inject(HttpTestingController);
    paymentAccount.load();
    api.expectOne('/api/payment-account').flush({ canTakePayments: false, registration: 'not-started', publishableKey: 'pk_test_served' });
  });

  it('makes the account token with the publishable key the api serves', () => {
    paymentAccount.connect(somePrefill);

    const { request } = api.expectOne({ method: 'POST', url: ACCOUNT_TOKENS });
    expect(request.headers.get('Authorization')).toBe('Bearer pk_test_served');
  });

  it('registers the payment account with the token', () => {
    paymentAccount.connect(somePrefill);
    api.expectOne({ method: 'POST', url: ACCOUNT_TOKENS }).flush({ id: 'accttok_test_1' });

    const { request } = api.expectOne({ method: 'POST', url: '/api/payment-account/registrations' });
    expect(request.body).toEqual({ registrationId: expect.any(String), accountToken: 'accttok_test_1' });
  });

  it('asks the api again while the registration is under way', () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    paymentAccount.connect(somePrefill);
    api.expectOne({ method: 'POST', url: ACCOUNT_TOKENS }).flush({ id: 'accttok_test_1' });
    api.expectOne({ method: 'POST', url: '/api/payment-account/registrations' }).flush(null, { status: 202, statusText: 'Accepted' });
    vi.advanceTimersByTime(2000);
    api.expectOne('/api/payment-account').flush({ canTakePayments: false, registration: 'started', publishableKey: 'pk_test_served' });

    vi.advanceTimersByTime(2000);

    expect(api.match('/api/payment-account')).toHaveLength(1);
  });

  it('carries the vendor on to Stripe once the registration is confirmed', () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    paymentAccount.connect(somePrefill);
    api.expectOne({ method: 'POST', url: ACCOUNT_TOKENS }).flush({ id: 'accttok_test_1' });
    api.expectOne({ method: 'POST', url: '/api/payment-account/registrations' }).flush(null, { status: 202, statusText: 'Accepted' });
    vi.advanceTimersByTime(2000);

    api.expectOne('/api/payment-account').flush({ canTakePayments: false, registration: 'confirmed', publishableKey: 'pk_test_served' });
    api
      .match({ method: 'POST', url: '/api/payment-account/onboarding-link' })
      .forEach((link) => link.flush({ url: 'https://connect.stripe.com/setup/e/acct_1/onboarding' }));

    expect(navigation.visited).toBe('https://connect.stripe.com/setup/e/acct_1/onboarding');
  });
});
