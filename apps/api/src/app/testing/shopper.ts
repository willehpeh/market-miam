import { expect } from 'vitest';
import { Url } from '@market-miam/common';
import { CheckoutId } from '@market-miam/ordering';
import { FAKE_STRIPE_KEY } from './fake-stripe';
import { Production } from './production';
import { StripeCustomer } from './stripe-customer';
import { VendorTakingOrders } from './vendor-taking-orders';
import { Visitor } from './visitor';

export type Basket = { dishId: string; quantity: number }[];

export class Shopper {
  constructor(
    private readonly production: Production,
    readonly name: string,
    private readonly email: string,
    private readonly address: string,
  ) {}

  async checksOut(vendor: VendorTakingOrders, marketId: string, basket: Basket): Promise<CheckoutId> {
    const checkout = await this.visitor().startCheckout(vendor.subdomain, { marketId, basket, customerName: this.name }).expect(200);
    return new StripeCustomer(this.production.stripeUrl, FAKE_STRIPE_KEY, vendor.accountId, this.email).pays(new Url(checkout.body.url));
  }

  async codeFrom(vendor: VendorTakingOrders, marketId: string, date: string, orderId: string): Promise<string> {
    const order = (await this.visitor().order(vendor.subdomain, marketId, date, orderId).expect(200)).body;
    expect(order).toMatchObject({ state: 'paid', code: expect.stringMatching(/^\d{6}$/) });
    return order.code;
  }

  async cancels(vendor: VendorTakingOrders, marketId: string, date: string, orderId: string): Promise<void> {
    await this.visitor().cancelOrder(vendor.subdomain, marketId, date, orderId).expect(204);
  }

  async orderAt(vendor: VendorTakingOrders, marketId: string, date: string, orderId: string): Promise<{ state: string }> {
    return (await this.visitor().order(vendor.subdomain, marketId, date, orderId).expect(200)).body;
  }

  private visitor(): Visitor {
    return Visitor.at(this.production.app, this.address);
  }
}
