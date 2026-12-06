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
