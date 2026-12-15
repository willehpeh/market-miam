import { Url } from '@market-miam/common';
import { CheckoutId } from '@market-miam/ordering';
import { Customer } from '@market-miam/testing';

export function checkoutIdAt(address: Url): CheckoutId {
  return new CheckoutId(new URL(address.value()).pathname.split('/').pop() ?? '');
}

export class StripeCustomer implements Customer {
  constructor(
    private readonly baseUrl: string,
    private readonly secretKey: string,
    private readonly accountId: string,
    private readonly email: string,
  ) {}

  pays(address: Url): Promise<CheckoutId> {
    return this.paysWith(address, 'tok_visa');
  }

  paysThenDisputes(address: Url): Promise<CheckoutId> {
    return this.paysWith(address, 'tok_createDispute');
  }

  async landsAfterPaying(address: Url): Promise<string> {
    return (await this.pageAt(address)).success_url;
  }

  async goesBackFrom(address: Url): Promise<string | undefined> {
    return (await this.pageAt(address)).cancel_url ?? undefined;
  }

  private async paysWith(address: Url, cardToken: string): Promise<CheckoutId> {
    const checkoutId = checkoutIdAt(address);
    const card = await this.post('v1/payment_methods', {
      type: 'card',
      'card[token]': cardToken,
      'billing_details[email]': this.email,
      'billing_details[name]': 'Test customer',
    });
    const { id } = (await card.json()) as { id: string };
    await this.post(`v1/payment_pages/${checkoutId.value()}/confirm`, { payment_method: id });
    return checkoutId;
  }

  private async pageAt(address: Url): Promise<{ success_url: string; cancel_url: string | null }> {
    const page = await fetch(new URL(`v1/checkout/sessions/${checkoutIdAt(address).value()}`, this.baseUrl), { headers: this.headers() });
    return (await page.json()) as { success_url: string; cancel_url: string | null };
  }

  private post(path: string, form: Record<string, string>): Promise<Response> {
    return fetch(new URL(path, this.baseUrl), {
      method: 'POST',
      headers: { ...this.headers(), 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(form),
    });
  }

  private headers(): Record<string, string> {
    return { authorization: `Bearer ${this.secretKey}`, 'stripe-version': '2026-10-28.endive', 'stripe-account': this.accountId };
  }
}
