import { Command } from '@nestjs/cqrs';
import { PaymentAccount } from '../payment-accounts/payment-account';

export class ObservePaymentAccount extends Command<void> {
  constructor(
    readonly account: PaymentAccount,
    readonly observedAt: string,
  ) { super(); }
}
