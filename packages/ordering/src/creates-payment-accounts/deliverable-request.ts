import { PaymentAccounts, Registration } from '../payment-accounts';
import { PaymentAccountRequest } from './payment-account-request';
import { RegistrationFailures } from './registration-failures';

export class DeliverableRequest implements PaymentAccountRequest {
  constructor(
    private readonly registration: Registration,
    private readonly accounts: PaymentAccounts,
    private readonly failures: RegistrationFailures,
  ) {}

  async send(): Promise<void> {
    if ((await this.accounts.createFor(this.registration)) === 'refused') {
      await this.failures.fail(this.registration);
    }
  }
}
