import { onTestFinished } from 'vitest';
import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideStore } from '@ngrx/store';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PaymentAccountFacade } from './payment-account.facade';

function providePaymentAccount(): EnvironmentProviders {
  return makeEnvironmentProviders([]);
}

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
