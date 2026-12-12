import { inject, Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { PaymentAccountFacade } from './payment-account.facade';
import { ContinueOnStripe, LoadPaymentAccount, paymentAccountFeature } from './payment-account.state';

@Injectable()
export class StorePaymentAccountFacade implements PaymentAccountFacade {
  private readonly store = inject(Store);

  readonly canTakePayments = this.store.selectSignal(paymentAccountFeature.selectCanTakePayments);
  readonly registration = this.store.selectSignal(paymentAccountFeature.selectRegistration);
  readonly connectionFailed = this.store.selectSignal(paymentAccountFeature.selectConnectionFailed);
  readonly connecting = this.store.selectSignal(paymentAccountFeature.selectConnecting);

  load(): void {
    this.store.dispatch(LoadPaymentAccount());
  }

  continueOnStripe(): void {
    this.store.dispatch(ContinueOnStripe());
  }
}
