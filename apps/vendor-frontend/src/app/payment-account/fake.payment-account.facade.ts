import { Injectable, signal } from '@angular/core';
import { PaymentAccountFacade } from './payment-account.facade';
import { PaymentAccountView } from './payment-account';

@Injectable()
export class FakePaymentAccountFacade implements PaymentAccountFacade {
  readonly canTakePayments = signal(false);
  loaded = false;

  answering(account: PaymentAccountView): void {}

  load(): void {
    this.loaded = true;
  }
}
