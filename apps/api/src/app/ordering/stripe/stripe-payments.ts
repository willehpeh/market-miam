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

type StripeLineItem = { description: string; quantity: number; metadata: Record<string, string>; price: { unit_amount: number } };

type StripePaidPage = {
  metadata: Record<string, string>;
  payment_intent: string;
  customer_details: { email: string };
  line_items: { data: StripeLineItem[] };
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
      marketDay: this.marketDayFrom(page.metadata),
      order: {
        orderId: new OrderId(page.metadata['orderId']),
        lines: page.line_items.data.map((item) => this.lineFrom(item)),
        paymentId: new PaymentId(page.payment_intent),
        accountId,
        acceptedTermsOfSale: new AcceptedTermsOfSale(page.metadata['acceptedTermsOfSale']),
        customerName: new CustomerName(page.metadata['customerName']),
        customerEmail: new Email(page.customer_details.email),
      },
    };
  }

  private pageFor(checkout: Checkout): Record<string, string> {
    const form: Record<string, string> = {
      mode: 'payment',
      success_url: this.successUrl.value(),
      expires_at: String(Math.floor(Date.parse(checkout.expiresAt.value()) / 1000)),
      'payment_intent_data[capture_method]': 'manual',
      ...this.metadataFor(checkout),
    };
    checkout.lines.forEach((line, index) => Object.assign(form, this.lineItemFor(line, index)));
    return form;
  }

  private metadataFor({ orderId, marketDay, acceptedTermsOfSale, customerName }: Checkout): Record<string, string> {
    const name = customerName.value();
    const metadata: Record<string, string> = {
      orderId: orderId.value(),
      ...marketDay.value(),
      acceptedTermsOfSale: acceptedTermsOfSale.value(),
      ...(name === undefined ? {} : { customerName: name }),
    };
    return Object.fromEntries(Object.entries(metadata).map(([key, value]) => [`metadata[${key}]`, value]));
  }

  private marketDayFrom({ vendorId, marketId, date }: Record<string, string>): VendorMarketDay {
    return VendorMarketDay.from({ vendorId, marketId, date });
  }

  private lineItemFor(line: OrderLine, index: number): Record<string, string> {
    const { dishId, variant, quantity, name, unitPrice, vatBasisPoints } = line.snapshot();
    const item = `line_items[${index}]`;
    return {
      [`${item}[quantity]`]: String(quantity),
      [`${item}[price_data][currency]`]: 'eur',
      [`${item}[price_data][unit_amount]`]: String(unitPrice),
      [`${item}[price_data][product_data][name]`]: name,
      [`${item}[metadata][dishId]`]: dishId,
      ...(variant === undefined ? {} : { [`${item}[metadata][variant]`]: variant }),
      ...(vatBasisPoints === undefined ? {} : { [`${item}[metadata][vatBasisPoints]`]: String(vatBasisPoints) }),
    };
  }

  private lineFrom({ description, quantity, metadata, price }: StripeLineItem): OrderLine {
    const { dishId, variant, vatBasisPoints } = metadata;
    return OrderLine.from({
      dishId,
      ...(variant === undefined ? {} : { variant }),
      quantity,
      name: description,
      unitPrice: price.unit_amount,
      ...(vatBasisPoints === undefined ? {} : { vatBasisPoints: Number(vatBasisPoints) }),
    });
  }
}
