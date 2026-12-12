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
