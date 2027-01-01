import { inject, Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { PaymentAccountFacade } from './payment-account.facade';
import { Connect, ContinueOnStripe, LoadPaymentAccount, OpenStripe, ResumeConnection, paymentAccountFeature } from './payment-account.state';
import { AccountPrefill } from './account-prefill';
import { RegistrationId } from './registration-id';

@Injectable()
export class StorePaymentAccountFacade implements PaymentAccountFacade {
  private readonly store = inject(Store);

  readonly canTakePayments = this.store.selectSignal(paymentAccountFeature.selectCanTakePayments);
  readonly registration = this.store.selectSignal(paymentAccountFeature.selectRegistration);
  readonly awaitingDetails = this.store.selectSignal(paymentAccountFeature.selectAwaitingDetails);
  readonly connectionFailed = this.store.selectSignal(paymentAccountFeature.selectConnectionFailed);
  readonly connecting = this.store.selectSignal(paymentAccountFeature.selectConnecting);
  readonly takingLonger = this.store.selectSignal(paymentAccountFeature.selectTakingLonger);
  readonly openingStripe = this.store.selectSignal(paymentAccountFeature.selectOpeningStripe);
  readonly openingFailed = this.store.selectSignal(paymentAccountFeature.selectOpeningFailed);

  load(): void {
    this.store.dispatch(LoadPaymentAccount());
  }

  resumeConnection(): void {
    this.store.dispatch(ResumeConnection());
  }

  continueOnStripe(): void {
    this.store.dispatch(ContinueOnStripe());
  }

  connect(prefill: AccountPrefill, registrationId: RegistrationId): void {
    this.store.dispatch(Connect({ details: prefill.details(), registrationId: registrationId.value() }));
  }

  openStripe(): void {
    this.store.dispatch(OpenStripe());
  }
}
