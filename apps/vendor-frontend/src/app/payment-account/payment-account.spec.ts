import { onTestFinished } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideStore } from '@ngrx/store';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PaymentAccountFacade } from './payment-account.facade';
import { providePaymentAccount } from './payment-account.providers';

describe('Payment account', () => {
  let facade: PaymentAccountFacade;
  let httpCtrl: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideStore(), providePaymentAccount(), provideHttpClientTesting()],
    });
    facade = TestBed.inject(PaymentAccountFacade);
    httpCtrl = TestBed.inject(HttpTestingController);
    onTestFinished(() => httpCtrl.verify());
  });

  it('says the vendor can take payments once the api says so', () => {
    facade.load();

    httpCtrl.expectOne('/api/payment-account').flush({ canTakePayments: true });

    expect(facade.canTakePayments()).toBe(true);
  });
});
