import { Command } from '@nestjs/cqrs';
import { Clock, Url } from '@market-miam/common';
import { FailPaymentAccountRegistration } from '../fail-payment-account-registration';
import { PaymentAccounts, StartedRegistration } from '../payment-accounts';
import { PaymentAccountRequest } from './payment-account-request';

export class DeliverableRequest implements PaymentAccountRequest {
  constructor(
    private readonly started: StartedRegistration,
    private readonly storefrontHome: Url,
    private readonly accounts: PaymentAccounts,
    private readonly clock: Clock,
  ) {}

  async deliver(): Promise<Command<unknown>[]> {
    const { vendorId, registrationId } = this.started;
    const outcome = await this.accounts.createFor({ ...this.started, businessUrl: this.storefrontHome });
    return outcome === 'refused' ? [new FailPaymentAccountRegistration(vendorId.value(), registrationId.value(), this.clock.now().value())] : [];
  }
}
