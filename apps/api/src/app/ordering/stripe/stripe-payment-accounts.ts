import { AccountCreation, PaymentAccount, PaymentAccounts, PaymentAccountsUnreachableError, Registration } from '@market-miam/ordering';
import { StripeApi } from './stripe-api';

const EXPRESS_COVERED_BY_STRIPE = '2026-10-28.preview';

type StripeAccount = {
  metadata: { vendorId: string; registrationId: string };
  configuration: { merchant: { capabilities: { card_payments: { status: string } } } };
  requirements: { summary: { minimum_deadline: { time: string | null } | null } };
};

export class StripePaymentAccounts implements PaymentAccounts {
  constructor(private readonly stripe: StripeApi) {}

  async createFor({ vendorId, registrationId, accountToken }: Registration): Promise<AccountCreation> {
    const response = await this.stripe.post('v2/core/accounts', {
      body: {
        account_token: accountToken,
        identity: { country: 'fr' },
        dashboard: 'express',
        defaults: { responsibilities: { fees_collector: 'stripe', losses_collector: 'stripe' } },
        configuration: { merchant: { capabilities: { card_payments: { requested: true } } } },
        metadata: { vendorId, registrationId },
      },
      idempotencyKey: registrationId,
      version: EXPRESS_COVERED_BY_STRIPE,
    });
    if (response.status === 429 || response.status >= 500) {
      throw new PaymentAccountsUnreachableError();
    }
    return response.ok ? 'created' : 'refused';
  }

  async find(accountId: string): Promise<PaymentAccount | undefined> {
    const response = await this.stripe.get(`v2/core/accounts/${accountId}?include=configuration.merchant&include=requirements`);
    const { metadata, configuration, requirements } = (await response.json()) as StripeAccount;
    return {
      accountId,
      vendorId: metadata.vendorId,
      registrationId: metadata.registrationId,
      cardPayments: configuration.merchant.capabilities.card_payments.status === 'active' ? 'active' : 'inactive',
      informationDueBy: requirements.summary.minimum_deadline?.time ?? undefined,
    };
  }
}
