import { Injectable, signal } from '@angular/core';
import { PaymentAccountFacade } from './payment-account.facade';
import { PaymentAccountView } from './payment-account';

@Injectable()
export class FakePaymentAccountFacade implements PaymentAccountFacade {
  private readonly taking = signal(false);
  private answer: PaymentAccountView = { canTakePayments: false };
  readonly canTakePayments = this.taking.asReadonly();

  answering(account: PaymentAccountView): void {
    this.answer = account;
  }

  load(): void {
    this.taking.set(this.answer.canTakePayments);
  }
}
