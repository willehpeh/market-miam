import { Command } from '@nestjs/cqrs';
import { Url } from '@market-miam/common';
import { PaymentAccounts, StartedRegistration } from '../payment-accounts';
import { PaymentAccountRequest } from './payment-account-request';
import { RegistrationFailures } from './registration-failures';

export class DeliverableRequest implements PaymentAccountRequest {
  constructor(
    private readonly started: StartedRegistration,
    private readonly storefrontHome: Url,
    private readonly accounts: PaymentAccounts,
    private readonly failures: RegistrationFailures,
  ) {}

  async send(): Promise<Command<unknown>[]> {
    const outcome = await this.accounts.createFor({ ...this.started, businessUrl: this.storefrontHome });
    return outcome === 'refused' ? [this.failures.failureOf(this.started)] : [];
  }
}
