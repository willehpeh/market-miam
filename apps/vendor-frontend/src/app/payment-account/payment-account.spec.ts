import { onTestFinished, vi } from 'vitest';
import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideStore } from '@ngrx/store';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { paymentAccountContract, somePrefill, someRegistrationId } from './payment-account.contract';
import { RegistrationStatus } from './payment-account';
import { RegistrationId } from './registration-id';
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
    resumeAnswered: (answer) => {
      paymentAccount.resumeConnection();
      api.expectOne('/api/payment-account').flush(answer);
    },
    continueUnanswered: () => {
      paymentAccount.continueOnStripe();
      api.expectOne('/api/payment-account/onboarding-link').flush(null, { status: 502, statusText: 'Bad Gateway' });
    },
    connectUnanswered: () => {
      paymentAccount.connect(somePrefill, someRegistrationId);
      api.expectOne({ method: 'POST', url: 'https://api.stripe.com/v2/core/account_tokens' }).error(new ProgressEvent('error'));
    },
    connectAgain: () => {
      paymentAccount.connect(somePrefill, someRegistrationId);
    },
    openUnanswered: () => {
      paymentAccount.openStripe();
      api.expectOne('/api/payment-account/dashboard-link').flush(null, { status: 502, statusText: 'Bad Gateway' });
    },
    openAgain: () => {
      paymentAccount.openStripe();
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

describe('Opening Stripe', () => {
  it('sends the vendor to the dashboard link the api makes', () => {
    const navigation = new FakeExternalNavigation();
    TestBed.configureTestingModule({
      providers: [provideStore(), providePaymentAccount(), provideHttpClientTesting(), { provide: ExternalNavigation, useValue: navigation }],
    });
    const paymentAccount = TestBed.inject(PaymentAccountFacade);

    paymentAccount.openStripe();
    TestBed.inject(HttpTestingController)
      .expectOne({ method: 'POST', url: '/api/payment-account/dashboard-link' })
      .flush({ url: 'https://connect.stripe.com/express/acct_1/login' });

    expect(navigation.visited).toBe('https://connect.stripe.com/express/acct_1/login');
  });
});

describe('Connecting to Stripe', () => {
  const ACCOUNT_TOKENS = { method: 'POST', url: 'https://api.stripe.com/v2/core/account_tokens' };
  const REGISTRATIONS = { method: 'POST', url: '/api/payment-account/registrations' };
  const ONBOARDING_LINK = { method: 'POST', url: '/api/payment-account/onboarding-link' };
  let paymentAccount: PaymentAccountFacade;
  let api: HttpTestingController;
  let navigation: FakeExternalNavigation;

  beforeEach(() => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    navigation = new FakeExternalNavigation();
    TestBed.configureTestingModule({
      providers: [provideStore(), providePaymentAccount(), provideHttpClientTesting(), { provide: ExternalNavigation, useValue: navigation }],
    });
    paymentAccount = TestBed.inject(PaymentAccountFacade);
    api = TestBed.inject(HttpTestingController);
    paymentAccount.load();
    answer('not-started');
  });

  function answer(registration: RegistrationStatus): void {
    api.expectOne('/api/payment-account').flush({ canTakePayments: false, registration, awaitingDetails: false, publishableKey: 'pk_test_served' });
  }

  function connectAndRegister(): void {
    paymentAccount.connect(somePrefill, someRegistrationId);
    api.expectOne(ACCOUNT_TOKENS).flush({ id: 'accttok_test_1' });
    api.expectOne(REGISTRATIONS).flush(null, { status: 202, statusText: 'Accepted' });
  }

  function poll(registration: RegistrationStatus): void {
    vi.advanceTimersByTime(2000);
    answer(registration);
  }

  it('makes the account token with the publishable key the api serves', () => {
    paymentAccount.connect(somePrefill, someRegistrationId);

    const { request } = api.expectOne(ACCOUNT_TOKENS);
    expect(request.headers.get('Authorization')).toBe('Bearer pk_test_served');
  });

  it('registers the payment account with the token', () => {
    paymentAccount.connect(somePrefill, someRegistrationId);
    api.expectOne(ACCOUNT_TOKENS).flush({ id: 'accttok_test_1' });

    const { request } = api.expectOne(REGISTRATIONS);
    expect(request.body).toEqual({ registrationId: expect.any(String), accountToken: 'accttok_test_1' });
  });

  it('asks the api again while the registration is under way', () => {
    connectAndRegister();
    poll('started');

    vi.advanceTimersByTime(2000);

    expect(api.match('/api/payment-account')).toHaveLength(1);
  });

  it('carries the vendor on to Stripe once the registration is confirmed', () => {
    connectAndRegister();

    poll('confirmed');
    api.match(ONBOARDING_LINK).forEach((link) => link.flush({ url: 'https://connect.stripe.com/setup/e/acct_1/onboarding' }));

    expect(navigation.visited).toBe('https://connect.stripe.com/setup/e/acct_1/onboarding');
  });

  it('asks the api again after resuming on a registration still open', () => {
    paymentAccount.resumeConnection();
    answer('started');

    vi.advanceTimersByTime(2000);

    expect(api.match('/api/payment-account')).toHaveLength(1);
  });

  it('carries the vendor on to Stripe once a resumed registration is confirmed', () => {
    paymentAccount.resumeConnection();
    answer('started');

    poll('confirmed');
    api.match(ONBOARDING_LINK).forEach((link) => link.flush({ url: 'https://connect.stripe.com/setup/e/acct_1/onboarding' }));

    expect(navigation.visited).toBe('https://connect.stripe.com/setup/e/acct_1/onboarding');
  });

  it('asks the api no more after resuming with no registration open', () => {
    paymentAccount.resumeConnection();
    answer('not-started');

    vi.advanceTimersByTime(2000);

    expect(api.match('/api/payment-account')).toHaveLength(0);
  });

  it('says the connection failed when Stripe refuses the token', () => {
    paymentAccount.connect(somePrefill, someRegistrationId);

    api.expectOne(ACCOUNT_TOKENS).flush({ error: { code: 'invalid_v2_key' } }, { status: 401, statusText: 'Unauthorized' });

    expect(paymentAccount.connectionFailed()).toBe(true);
  });

  it('says the connection failed when the registration can’t be posted', () => {
    paymentAccount.connect(somePrefill, someRegistrationId);
    api.expectOne(ACCOUNT_TOKENS).flush({ id: 'accttok_test_1' });

    api.expectOne(REGISTRATIONS).flush(null, { status: 502, statusText: 'Bad Gateway' });

    expect(paymentAccount.connectionFailed()).toBe(true);
  });

  it('says the connection failed when the registration fails', () => {
    connectAndRegister();

    poll('failed');

    expect(paymentAccount.connectionFailed()).toBe(true);
  });

  function waitThirtySecondsOnAnOpenRegistration(): void {
    for (let polled = 0; polled < 15; polled++) {
      poll('started');
    }
  }

  it('shows no failure, and the connection still under way, when the registration is still open after 30 seconds', () => {
    connectAndRegister();

    waitThirtySecondsOnAnOpenRegistration();

    expect(paymentAccount.connectionFailed()).toBe(false);
    expect(paymentAccount.connecting()).toBe(true);
  });

  it('says the connection is taking longer only once the registration is still open after 30 seconds', () => {
    connectAndRegister();
    poll('started');
    const takingLongerAtFirst = paymentAccount.takingLonger();

    for (let polled = 0; polled < 14; polled++) {
      poll('started');
    }

    expect(takingLongerAtFirst).toBe(false);
    expect(paymentAccount.takingLonger()).toBe(true);
  });

  it('asks the api every 10 seconds, no longer every 2, once 30 seconds have passed', () => {
    connectAndRegister();
    waitThirtySecondsOnAnOpenRegistration();

    vi.advanceTimersByTime(8000);
    const askedWithinEightSeconds = api.match('/api/payment-account').length;
    vi.advanceTimersByTime(2000);

    expect(askedWithinEightSeconds).toBe(0);
    expect(api.match('/api/payment-account')).toHaveLength(1);
  });

  it('carries the vendor on to Stripe when the registration is confirmed after more than 30 seconds', () => {
    connectAndRegister();
    waitThirtySecondsOnAnOpenRegistration();

    vi.advanceTimersByTime(10_000);
    answer('confirmed');
    api.match(ONBOARDING_LINK).forEach((link) => link.flush({ url: 'https://connect.stripe.com/setup/e/acct_1/onboarding' }));

    expect(navigation.visited).toBe('https://connect.stripe.com/setup/e/acct_1/onboarding');
  });

  it('registers under the registration ID it is given, again on retry', () => {
    const registrationId = new RegistrationId('registration-1');
    paymentAccount.connect(somePrefill, registrationId);
    api.expectOne(ACCOUNT_TOKENS).flush({ id: 'accttok_test_1' });
    api.expectOne(REGISTRATIONS).flush(null, { status: 502, statusText: 'Bad Gateway' });

    paymentAccount.connect(somePrefill, registrationId);
    api.expectOne(ACCOUNT_TOKENS).flush({ id: 'accttok_test_2' });

    expect(api.expectOne(REGISTRATIONS).request.body).toEqual({ registrationId: 'registration-1', accountToken: 'accttok_test_2' });
  });

  it('says where the registration stands once it settles', () => {
    connectAndRegister();

    poll('confirmed');

    expect(paymentAccount.registration()).toBe('confirmed');
  });
});
