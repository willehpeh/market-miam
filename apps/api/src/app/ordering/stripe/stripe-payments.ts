import { trace } from '@opentelemetry/api';
import { Email, Url } from '@market-miam/common';
import {
  AcceptedTermsOfSale,
  Amount,
  Checkout,
  CheckoutId,
  CompletedCheckout,
  CustomerName,
  OrderLine,
  PaidOrder,
  PaymentAccountId,
  PaymentId,
  PaymentNotTakenError,
  Payments,
} from '@market-miam/ordering';
import { CheckoutNotFoundAtStripeError } from './checkout-not-found-at-stripe.error';
import { CheckoutRefusedByStripeError } from './checkout-refused-by-stripe.error';
import { CheckoutWithoutOrderIdError } from './checkout-without-order-id.error';
import { OrderMetadata } from './order-metadata';
import { PaymentNotFoundAtStripeError } from './payment-not-found-at-stripe.error';
import { PaymentWithoutOrderIdError } from './payment-without-order-id.error';
import { StripeApi } from './stripe-api';
import { StripeForm } from './stripe-form';

type StripePage = { url: string };

type StripeLineItem = { description: string; quantity: number; metadata: Record<string, string>; price: { unit_amount: number } };

type StripePayment = { metadata: Record<string, string>; status: string; amount_received: number };

type StripeRefusal = { error: { code: string; message: string } };

type StripePaidPage = {
  metadata: Record<string, string>;
  payment_intent: string;
  customer_details: { email: string };
  line_items: { data: StripeLineItem[] };
};

const tracer = trace.getTracer('stripe-payments');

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

  async capture(accountId: PaymentAccountId, paymentId: PaymentId): Promise<void> {
    const response = await this.stripe.postForm(`v1/payment_intents/${paymentId.value()}/capture`, {
      form: new StripeForm(),
      idempotencyKey: `capture-${paymentId.value()}`,
      account: accountId.value(),
    });
    if (!response.ok) {
      const { error } = (await response.json()) as StripeRefusal;
      tracer
        .startSpan('capture refused', {
          attributes: {
            'payment.id': paymentId.value(),
            'payment.account_id': accountId.value(),
            'stripe.status': response.status,
            'stripe.error.code': error.code,
            'stripe.error.message': error.message,
            'exception.slug': 'capture-refused',
          },
        })
        .end();
    }
  }

  release(): Promise<void> {
    throw new Error('StripePayments does not release a hold yet');
  }

  refund(): Promise<void> {
    throw new Error('StripePayments does not refund yet');
  }

  async amountTaken(accountId: PaymentAccountId, paymentId: PaymentId): Promise<Amount> {
    const response = await this.stripe.get(`v1/payment_intents/${paymentId.value()}`, accountId.value());
    const { status, amount_received } = (await response.json()) as StripePayment;
    if (status !== 'succeeded') {
      throw new PaymentNotTakenError(paymentId);
    }
    return new Amount(amount_received);
  }

  async orderOf(accountId: PaymentAccountId, paymentId: PaymentId): Promise<PaidOrder> {
    const response = await this.stripe.get(`v1/payment_intents/${paymentId.value()}`, accountId.value());
    if (!response.ok) {
      throw new PaymentNotFoundAtStripeError(accountId, paymentId, response.status);
    }
    const { metadata } = (await response.json()) as StripePayment;
    return OrderMetadata.readFrom(metadata, () => new PaymentWithoutOrderIdError(paymentId)).paidOrder();
  }

  async completedCheckout(accountId: PaymentAccountId, checkoutId: CheckoutId): Promise<CompletedCheckout> {
    const response = await this.stripe.get(`v1/checkout/sessions/${checkoutId.value()}?expand[]=line_items`, accountId.value());
    if (!response.ok) {
      throw new CheckoutNotFoundAtStripeError(accountId, checkoutId, response.status);
    }
    const page = (await response.json()) as StripePaidPage;
    const { marketDay, orderId } = OrderMetadata.readFrom(page.metadata, () => new CheckoutWithoutOrderIdError(checkoutId)).paidOrder();
    return {
      marketDay,
      order: {
        orderId,
        lines: page.line_items.data.map((item) => this.lineFrom(item)),
        paymentId: new PaymentId(page.payment_intent),
        accountId,
        acceptedTermsOfSale: new AcceptedTermsOfSale(page.metadata['acceptedTermsOfSale']),
        customerName: new CustomerName(page.metadata['customerName']),
        customerEmail: new Email(page.customer_details.email),
      },
    };
  }

  private pageFor(checkout: Checkout): StripeForm {
    const order = new OrderMetadata(checkout.orderId, checkout.marketDay);
    return new StripeForm()
      .with({
        mode: 'payment',
        success_url: checkout.successAddress.value(),
        cancel_url: checkout.cancelAddress.value(),
        expires_at: String(Math.floor(Date.parse(checkout.expiresAt.value()) / 1000)),
      })
      .within('payment_intent_data', new StripeForm().with({ capture_method: 'manual' }).within('metadata', order.form()))
      .within(
        'metadata',
        order.form().with({ acceptedTermsOfSale: checkout.acceptedTermsOfSale.value(), customerName: checkout.customerName.value() }),
      )
      .within('line_items', StripeForm.listing(checkout.lines.map(line => this.lineItemFor(line))));
  }

  private lineItemFor(line: OrderLine): StripeForm {
    const { dishId, variantId, variant, quantity, name, unitPrice, vatBasisPoints } = line.snapshot();
    return new StripeForm()
      .with({ quantity: String(quantity) })
      .within(
        'price_data',
        new StripeForm().with({ currency: 'eur', unit_amount: String(unitPrice) }).within('product_data', new StripeForm().with({ name })),
      )
      .within('metadata', new StripeForm().with({ dishId, variantId, variant, vatBasisPoints: vatBasisPoints?.toString() }));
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
