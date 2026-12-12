import { Injectable, signal } from '@angular/core';
import { PaymentAccountFacade } from './payment-account.facade';
import { PaymentAccountView, RegistrationStatus } from './payment-account';

@Injectable()
export class FakePaymentAccountFacade implements PaymentAccountFacade {
  private readonly taking = signal(false);
  private readonly registering = signal<RegistrationStatus>('not-started');
  private answer: PaymentAccountView = { canTakePayments: false, registration: 'not-started' };
  readonly canTakePayments = this.taking.asReadonly();
  readonly registration = this.registering.asReadonly();
  continuedOnStripe = false;

  answering(account: PaymentAccountView): void {
    this.answer = account;
  }

  continueOnStripe(): void {
    this.continuedOnStripe = true;
  }

  load(): void {
    this.taking.set(this.answer.canTakePayments);
    this.registering.set(this.answer.registration);
  }
}
