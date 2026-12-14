import { Email, Url } from '@market-miam/common';
import {
  AcceptedTermsOfSale,
  Checkout,
  CheckoutId,
  CompletedCheckout,
  CustomerName,
  OrderId,
  OrderLine,
  PaidOrder,
  PaymentAccountId,
  PaymentId,
  Payments,
  VendorMarketDay,
} from '@market-miam/ordering';
import { CheckoutNotFoundAtStripeError } from './checkout-not-found-at-stripe.error';
import { CheckoutRefusedByStripeError } from './checkout-refused-by-stripe.error';
import { CheckoutWithoutOrderIdError } from './checkout-without-order-id.error';
import { PaymentNotFoundAtStripeError } from './payment-not-found-at-stripe.error';
import { PaymentWithoutOrderIdError } from './payment-without-order-id.error';
import { StripeApi } from './stripe-api';

type StripePage = { url: string };

type StripeLineItem = { description: string; quantity: number; metadata: Record<string, string>; price: { unit_amount: number } };

type StripePayment = { metadata: Record<string, string> };

type StripePaidPage = {
  metadata: Record<string, string>;
  payment_intent: string;
  customer_details: { email: string };
  line_items: { data: StripeLineItem[] };
};

export class StripePayments implements Payments {
  constructor(private readonly stripe: StripeApi) {}

  async startCheckout(accountId: PaymentAccountId, checkout: Checkout): Promise<Url> {
    const response = await this.stripe.postForm('v1/checkout/sessions', {
      form: this.pageFor(checkout),
      idempotencyKey: checkout.orderId.value(),
      account: accountId.value(),
    });
    if (!response.ok) {
      throw new CheckoutRefusedByStripeError(response.status, await response.text());
    }
    const { url } = (await response.json()) as StripePage;
    return new Url(url);
  }

  capture(): Promise<void> {
    throw new Error('StripePayments does not capture yet');
  }

  release(): Promise<void> {
    throw new Error('StripePayments does not release a hold yet');
  }

  refund(): Promise<void> {
    throw new Error('StripePayments does not refund yet');
  }

  async orderOf(accountId: PaymentAccountId, paymentId: PaymentId): Promise<PaidOrder> {
    const response = await this.stripe.get(`v1/payment_intents/${paymentId.value()}`, accountId.value());
    if (!response.ok) {
      throw new PaymentNotFoundAtStripeError(accountId, paymentId, response.status);
    }
    const { metadata } = (await response.json()) as StripePayment;
    if (metadata['orderId'] === undefined) {
      throw new PaymentWithoutOrderIdError(paymentId);
    }
    return { marketDay: this.marketDayFrom(metadata), orderId: new OrderId(metadata['orderId']) };
  }

  async completedCheckout(accountId: PaymentAccountId, checkoutId: CheckoutId): Promise<CompletedCheckout> {
    const response = await this.stripe.get(`v1/checkout/sessions/${checkoutId.value()}?expand[]=line_items`, accountId.value());
    if (!response.ok) {
      throw new CheckoutNotFoundAtStripeError(accountId, checkoutId, response.status);
    }
    const page = (await response.json()) as StripePaidPage;
    if (page.metadata['orderId'] === undefined) {
      throw new CheckoutWithoutOrderIdError(checkoutId);
    }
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
      success_url: checkout.successAddress.value(),
      cancel_url: checkout.cancelAddress.value(),
      expires_at: String(Math.floor(Date.parse(checkout.expiresAt.value()) / 1000)),
      'payment_intent_data[capture_method]': 'manual',
      ...this.metadataFor(checkout),
      ...formFields('payment_intent_data[metadata]', { orderId: checkout.orderId.value(), ...checkout.marketDay.value() }),
    };
    checkout.lines.forEach((line, index) => Object.assign(form, this.lineItemFor(line, index)));
    return form;
  }

  private metadataFor({ orderId, marketDay, acceptedTermsOfSale, customerName }: Checkout): Record<string, string> {
    return formFields('metadata', {
      orderId: orderId.value(),
      ...marketDay.value(),
      acceptedTermsOfSale: acceptedTermsOfSale.value(),
      customerName: customerName.value(),
    });
  }

  private marketDayFrom({ vendorId, marketId, date }: Record<string, string>): VendorMarketDay {
    return VendorMarketDay.from({ vendorId, marketId, date });
  }

  private lineItemFor(line: OrderLine, index: number): Record<string, string> {
    const { dishId, variantId, variant, quantity, name, unitPrice, vatBasisPoints } = line.snapshot();
    const item = `line_items[${index}]`;
    return {
      ...formFields(item, { quantity: String(quantity) }),
      ...formFields(`${item}[price_data]`, { currency: 'eur', unit_amount: String(unitPrice) }),
      ...formFields(`${item}[price_data][product_data]`, { name }),
      ...formFields(`${item}[metadata]`, { dishId, variantId, variant, vatBasisPoints: vatBasisPoints?.toString() }),
    };
  }

  private lineFrom({ description, quantity, metadata, price }: StripeLineItem): OrderLine {
    const { dishId, variantId, variant, vatBasisPoints } = metadata;
    return OrderLine.from({
      dishId,
      variantId,
      variant,
      quantity,
      name: description,
      unitPrice: price.unit_amount,
      vatBasisPoints: vatBasisPoints === undefined ? undefined : Number(vatBasisPoints),
    });
  }
}

function formFields(prefix: string, fields: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(Object.entries(fields).flatMap(([key, value]) => (value === undefined ? [] : [[`${prefix}[${key}]`, value]])));
}
