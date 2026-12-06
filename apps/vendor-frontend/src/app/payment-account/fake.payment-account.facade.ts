import { Injectable, signal } from '@angular/core';
import { PaymentAccountFacade } from './payment-account.facade';
import { PaymentAccountView } from './payment-account';

@Injectable()
export class FakePaymentAccountFacade implements PaymentAccountFacade {
  readonly canTakePayments = signal(false);
  private answer: PaymentAccountView = { canTakePayments: false };
  loaded = false;

  answering(account: PaymentAccountView): void {
    this.answer = account;
  }

  load(): void {
    this.loaded = true;
    this.canTakePayments.set(this.answer.canTakePayments);
  }
}
