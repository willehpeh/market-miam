import { AccountCreation, PaymentAccount, PaymentAccounts, Registration } from '@market-miam/ordering';
import { StripeApi } from './stripe-api';

export class StripePaymentAccounts implements PaymentAccounts {
  constructor(private readonly stripe: StripeApi) {}

  async createFor({ vendorId, registrationId, accountToken }: Registration): Promise<AccountCreation> {
    const response = await this.stripe.post('v2/core/accounts', {
      account_token: accountToken,
      identity: { country: 'fr' },
      dashboard: 'express',
      defaults: { responsibilities: { fees_collector: 'stripe', losses_collector: 'stripe' } },
      configuration: { merchant: { capabilities: { card_payments: { requested: true } } } },
      metadata: { vendorId, registrationId },
    }, registrationId);
    return response.ok ? 'created' : 'refused';
  }

  async find(): Promise<PaymentAccount | undefined> {
    return undefined;
  }
}
