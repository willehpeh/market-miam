import {
  AccountCreation,
  CardPaymentsDisabled,
  CardPaymentsEnabled,
  DetailsAwaited,
  DetailsProvided,
  InformationDue,
  Onboarding,
  NoSuchPaymentAccount,
  NothingDue,
  PaymentAccount,
  PaymentAccountReading,
  PaymentAccountId,
  PaymentAccounts,
  Registration,
  RegistrationId,
} from '@market-miam/ordering';
import { randomUUID } from 'node:crypto';
import { Url } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import { StripeApi } from './stripe-api';
import { StripeRefusal } from './stripe-refusal';
import { AccountClosedAtStripeError } from './account-closed-at-stripe.error';
import { AccountReadRefusedByStripeError } from './account-read-refused-by-stripe.error';
import { DashboardLinkRefusedByStripeError } from './dashboard-link-refused-by-stripe.error';
import { OnboardingLinkRefusedByStripeError } from './onboarding-link-refused-by-stripe.error';

const EXPRESS_COVERED_BY_STRIPE = '2026-11-18.endive';
const PREPARED_DISHES = 'Plats préparés vendus sur les marchés, commandés en ligne et retirés au stand.';
const CATERER = '5811';

type StripeInvalidFields = { error: { invalid_fields?: { field: string }[] } };

type StripeAccountPage = { data: { metadata: { registrationId?: string } }[]; next_page_url: string | null };

type ClosedStripeAccount = { closed: true };

type StripeAccount = {
  closed: false;
  metadata: { vendorId: string; registrationId: string };
  configuration: { merchant: { capabilities: { card_payments: { status: string } } } };
  requirements: {
    entries: { awaiting_action_from: string }[];
    summary: { minimum_deadline: { time: string | null } | null } | null;
  };
};

export class StripePaymentAccounts implements PaymentAccounts {
  constructor(private readonly stripe: StripeApi) {}

  async createFor(registration: Registration): Promise<AccountCreation> {
    const registrationId = registration.registrationId.value();
    const response = await this.stripe.post('v2/core/accounts', {
      body: this.accountFor(registration),
      idempotencyKey: registrationId,
      version: EXPRESS_COVERED_BY_STRIPE,
    });
    if (response.ok) {
      return 'created';
    }
    const tokenIsSpent = (await StripeRefusal.readFrom(response)).hasCode('token_expired', 'token_already_used');
    return tokenIsSpent && (await this.anyAccountMadeFor(registrationId)) ? 'created' : 'refused';
  }

  async onboardingLinkFor(accountId: PaymentAccountId, { returnAddress, refreshAddress }: Onboarding): Promise<Url> {
    const response = await this.stripe.post('v2/core/account_links', {
      body: {
        account: accountId.value(),
        use_case: {
          type: 'account_onboarding',
          account_onboarding: { return_url: returnAddress.value(), refresh_url: refreshAddress.value() },
        },
      },
      idempotencyKey: randomUUID(),
    });
    if (!response.ok) {
      throw new OnboardingLinkRefusedByStripeError(response.status, await response.text());
    }
    const { url } = (await response.json()) as { url: string };
    return new Url(url);
  }

  async dashboardLinkFor(accountId: PaymentAccountId): Promise<Url> {
    const response = await this.stripe.post(`v1/accounts/${accountId.value()}/login_links`, { body: {}, idempotencyKey: randomUUID() });
    if (!response.ok) {
      throw new DashboardLinkRefusedByStripeError(response.status, await response.text());
    }
    const { url } = (await response.json()) as { url: string };
    return new Url(url);
  }

  async read(accountId: PaymentAccountId): Promise<PaymentAccountReading> {
    const response = await this.stripe.getAccount(accountId);
    if (!response.ok) {
      const answer = await response.text();
      if (this.refusesTheIdAsNoAccounts(response.status, answer)) {
        return new NoSuchPaymentAccount();
      }
      throw new AccountReadRefusedByStripeError(response.status, answer);
    }
    const account = (await response.json()) as StripeAccount | ClosedStripeAccount;
    if (account.closed) {
      throw new AccountClosedAtStripeError(accountId);
    }
    const { metadata, configuration, requirements } = account;
    const dueBy = requirements.summary?.minimum_deadline?.time;
    return new PaymentAccount(
      new VendorId(metadata.vendorId),
      new RegistrationId(metadata.registrationId),
      accountId,
      configuration.merchant.capabilities.card_payments.status === 'active' ? new CardPaymentsEnabled() : new CardPaymentsDisabled(),
      dueBy ? new InformationDue(dueBy) : new NothingDue(),
      requirements.entries.some((entry) => entry.awaiting_action_from === 'user') ? new DetailsAwaited() : new DetailsProvided(),
    );
  }

  private refusesTheIdAsNoAccounts(status: number, answer: string): boolean {
    if (status !== 400) {
      return false;
    }
    const { error } = JSON.parse(answer) as StripeInvalidFields;
    return (error.invalid_fields ?? []).some(({ field }) => field === 'id');
  }

  private accountFor({ vendorId, registrationId, accountToken, businessUrl }: Registration): object {
    return {
      account_token: accountToken.value(),
      identity: { country: 'fr' },
      dashboard: 'express',
      defaults: {
        responsibilities: { fees_collector: 'stripe', losses_collector: 'stripe' },
        profile: { business_url: businessUrl.value(), product_description: PREPARED_DISHES },
      },
      configuration: { merchant: { mcc: CATERER, capabilities: { card_payments: { requested: true } } } },
      metadata: { vendorId: vendorId.value(), registrationId: registrationId.value() },
    };
  }

  private async anyAccountMadeFor(registrationId: string): Promise<boolean> {
    let page: string | null = 'v2/core/accounts?limit=20';
    while (page) {
      const { data, next_page_url }: StripeAccountPage = await (await this.stripe.get(page)).json();
      if (data.some(({ metadata }) => metadata.registrationId === registrationId)) {
        return true;
      }
      page = next_page_url;
    }
    return false;
  }
}
