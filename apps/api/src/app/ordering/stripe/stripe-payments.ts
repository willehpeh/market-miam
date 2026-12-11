import { Email, Url } from '@market-miam/common';
import {
  AcceptedTermsOfSale,
  Checkout,
  CheckoutId,
  CompletedCheckout,
  CustomerName,
  OrderId,
  OrderLine,
  PaymentAccountId,
  PaymentId,
  Payments,
  VendorMarketDay,
} from '@market-miam/ordering';
import { StripeApi } from './stripe-api';

type StripePage = { url: string };

type StripePaidPage = {
  metadata: Record<string, string>;
  payment_intent: string;
  customer_details: { email: string };
  line_items: { data: { description: string; quantity: number; metadata: Record<string, string>; price: { unit_amount: number } }[] };
};

export class StripePayments implements Payments {
  constructor(
    private readonly stripe: StripeApi,
    private readonly successUrl: Url,
  ) {}

  async startCheckout(accountId: PaymentAccountId, checkout: Checkout): Promise<Url> {
    const response = await this.stripe.postForm('v1/checkout/sessions', {
      form: this.pageFor(checkout),
      idempotencyKey: checkout.orderId.value(),
      account: accountId.value(),
    });
    const { url } = (await response.json()) as StripePage;
    return new Url(url);
  }

  async completedCheckout(accountId: PaymentAccountId, checkoutId: CheckoutId): Promise<CompletedCheckout> {
    const response = await this.stripe.get(`v1/checkout/sessions/${checkoutId.value()}?expand[]=line_items`, accountId.value());
    const page = (await response.json()) as StripePaidPage;
    return {
      marketDay: VendorMarketDay.from({ vendorId: page.metadata['vendorId'], marketId: page.metadata['marketId'], date: page.metadata['date'] }),
      order: {
        orderId: new OrderId(page.metadata['orderId']),
        lines: page.line_items.data.map(({ description, quantity, metadata, price }) =>
          OrderLine.from({ dishId: metadata['dishId'], ...this.variantOf(metadata), quantity, name: description, unitPrice: price.unit_amount }),
        ),
        paymentId: new PaymentId(page.payment_intent),
        accountId,
        acceptedTermsOfSale: new AcceptedTermsOfSale(page.metadata['acceptedTermsOfSale']),
        customerName: new CustomerName(undefined),
        customerEmail: new Email(page.customer_details.email),
      },
    };
  }

  private pageFor({ orderId, marketDay, lines, expiresAt, acceptedTermsOfSale }: Checkout): Record<string, string> {
    const form: Record<string, string> = {
      mode: 'payment',
      success_url: this.successUrl.value(),
      expires_at: String(Math.floor(Date.parse(expiresAt.value()) / 1000)),
      'payment_intent_data[capture_method]': 'manual',
      'metadata[orderId]': orderId.value(),
      ...this.metadataOf(marketDay),
      'metadata[acceptedTermsOfSale]': acceptedTermsOfSale.value(),
    };
    lines.forEach((line, index) => Object.assign(form, this.lineItem(line, index)));
    return form;
  }

  private metadataOf(marketDay: VendorMarketDay): Record<string, string> {
    const { vendorId, marketId, date } = marketDay.value();
    return { 'metadata[vendorId]': vendorId, 'metadata[marketId]': marketId, 'metadata[date]': date };
  }

  private lineItem(line: OrderLine, index: number): Record<string, string> {
    const { dishId, variant, quantity, name, unitPrice } = line.snapshot();
    const item = `line_items[${index}]`;
    return {
      [`${item}[quantity]`]: String(quantity),
      [`${item}[price_data][currency]`]: 'eur',
      [`${item}[price_data][unit_amount]`]: String(unitPrice),
      [`${item}[price_data][product_data][name]`]: name,
      [`${item}[metadata][dishId]`]: dishId,
      ...(variant === undefined ? {} : { [`${item}[metadata][variant]`]: variant }),
    };
  }

  private variantOf(metadata: Record<string, string>): { variant?: string } {
    return metadata['variant'] === undefined ? {} : { variant: metadata['variant'] };
  }
}
