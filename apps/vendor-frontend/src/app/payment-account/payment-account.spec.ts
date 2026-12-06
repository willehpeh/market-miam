import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideStore } from '@ngrx/store';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { paymentAccountContract } from './payment-account.contract';
import { PaymentAccountFacade } from './payment-account.facade';
import { providePaymentAccount } from './payment-account.providers';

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
  };
});

class SpyErrorHandler implements ErrorHandler {
  readonly handled: unknown[] = [];

  handleError(error: unknown): void {
    this.handled.push(error);
  }
}

describe('The store payment account', () => {
  it('reports no error when the api cannot say', () => {
    const errors = new SpyErrorHandler();
    TestBed.configureTestingModule({
      providers: [provideStore(), providePaymentAccount(), provideHttpClientTesting(), { provide: ErrorHandler, useValue: errors }],
    });
    const paymentAccount = TestBed.inject(PaymentAccountFacade);

    paymentAccount.load();
    TestBed.inject(HttpTestingController).expectOne('/api/payment-account').flush(null, { status: 404, statusText: 'Not Found' });

    expect(errors.handled).toEqual([]);
  });
});
