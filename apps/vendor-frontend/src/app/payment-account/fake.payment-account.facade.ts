import { Injectable, signal } from '@angular/core';
import { PaymentAccountFacade } from './payment-account.facade';

@Injectable()
export class FakePaymentAccountFacade implements PaymentAccountFacade {
  readonly canTakePayments = signal(false);
  loaded = false;

  load(): void {
    this.loaded = true;
  }
}
