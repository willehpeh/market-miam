import { randomUUID } from 'node:crypto';
import { Email, Url } from '@market-miam/common';
import {
  AcceptedTermsOfSale,
  Amount,
  Capture,
  CaptureRefusedError,
  Checkout,
  CheckoutId,
  CompletedCheckout,
  CustomerName,
  DisputeId,
  IssuedRefund,
  OrderLine,
  PaidOrder,
  PaymentAccountId,
  PaymentId,
  Payments,
  RaisedDispute,
  RefundId,
  RefundRefusedError,
  ReleaseRefusedError,
} from '@market-miam/ordering';
import { CheckoutNotFoundAtStripeError } from './checkout-not-found-at-stripe.error';
import { CheckoutRefusedByStripeError } from './checkout-refused-by-stripe.error';
import { CheckoutWithoutOrderIdError } from './checkout-without-order-id.error';
import { Dispute } from './dispute';
import { OrderMetadata } from './order-metadata';
import { PaymentIntent } from './payment-intent';
import { Refund } from './refund';
import { StripeApi } from './stripe-api';
import { StripeForm } from './stripe-form';
import { StripeRefusal } from './stripe-refusal';

type StripePage = { url: string };

type StripeLineItem = { description: string; quantity: number; metadata: Record<string, string>; price: { unit_amount: number } };

type StripePaidPage = {
  metadata: Record<string, string>;
  payment_intent: string;
  customer_details: { email: string };
  line_items: { data: StripeLineItem[] };
};

const ALREADY_REFUNDED = 'charge_already_refunded';
const CAPTURED = 'succeeded';
const DECLINED_BY_THE_BANK = 'card_declined';
const RELEASED = 'canceled';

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

  async capture(accountId: PaymentAccountId, paymentId: PaymentId): Promise<Capture> {
    const response = await this.stripe.postForm(`v1/payment_intents/${paymentId.value()}/capture`, {
      form: new StripeForm(),
      idempotencyKey: this.keyOfThisTry('capture', paymentId),
      account: accountId.value(),
    });
    if (response.ok) {
      return 'captured';
    }
    const refusal = await StripeRefusal.readFrom(response);
    if (refusal.foundThePayment(CAPTURED)) {
      return 'captured';
    }
    if (refusal.hasCode(DECLINED_BY_THE_BANK)) {
      return 'declined';
    }
    throw refusal.asError((code) => new CaptureRefusedError(paymentId, code));
  }

  async release(accountId: PaymentAccountId, paymentId: PaymentId): Promise<void> {
    const response = await this.stripe.postForm(`v1/payment_intents/${paymentId.value()}/cancel`, {
      form: new StripeForm(),
      idempotencyKey: this.keyOfThisTry('release', paymentId),
      account: accountId.value(),
    });
    if (response.ok) {
      return;
    }
    const refusal = await StripeRefusal.readFrom(response);
    if (!refusal.foundThePayment(RELEASED)) {
      throw refusal.asError((code) => new ReleaseRefusedError(paymentId, code));
    }
    refusal.noteAs('hold already gone', { 'payment.id': paymentId.value() });
  }

  async refund(accountId: PaymentAccountId, paymentId: PaymentId): Promise<void> {
    const response = await this.stripe.postForm('v1/refunds', {
      form: new StripeForm().with({ payment_intent: paymentId.value() }),
      idempotencyKey: this.keyOfThisTry('refund', paymentId),
      account: accountId.value(),
    });
    await this.throwUnlessDone(response, (refusal) => refusal.hasCode(ALREADY_REFUNDED), (code) => new RefundRefusedError(paymentId, code));
  }

  async issuedRefund(accountId: PaymentAccountId, refundId: RefundId): Promise<IssuedRefund> {
    return (await Refund.readFrom(await this.stripe.get(`v1/refunds/${refundId.value()}`, accountId.value()), accountId, refundId)).issued();
  }

  async raisedDispute(accountId: PaymentAccountId, disputeId: DisputeId): Promise<RaisedDispute> {
    return (await Dispute.readFrom(await this.stripe.get(`v1/disputes/${disputeId.value()}`, accountId.value()), accountId, disputeId)).raised();
  }

  async amountTaken(accountId: PaymentAccountId, paymentId: PaymentId): Promise<Amount> {
    return (await this.paymentIntent(accountId, paymentId)).amountTaken();
  }

  async orderOf(accountId: PaymentAccountId, paymentId: PaymentId): Promise<PaidOrder> {
    return (await this.paymentIntent(accountId, paymentId)).paidOrder();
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

  private keyOfThisTry(call: string, paymentId: PaymentId): string {
    return `${call}-${paymentId.value()}-${randomUUID()}`;
  }

  private async throwUnlessDone(response: Response, alreadyDone: (refusal: StripeRefusal) => boolean, refused: (code?: string) => Error): Promise<void> {
    if (response.ok) {
      return;
    }
    const refusal = await StripeRefusal.readFrom(response);
    if (!alreadyDone(refusal)) {
      throw refusal.asError(refused);
    }
  }

  private async paymentIntent(accountId: PaymentAccountId, paymentId: PaymentId): Promise<PaymentIntent> {
    return PaymentIntent.readFrom(await this.stripe.get(`v1/payment_intents/${paymentId.value()}`, accountId.value()), accountId, paymentId);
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
