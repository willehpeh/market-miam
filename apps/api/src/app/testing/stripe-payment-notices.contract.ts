import { describe, expect, it } from 'vitest';
import { aCheckout, Customer } from '@market-miam/testing';
import { PaymentAccountId, PaymentId, Payments, RefundId } from '@market-miam/ordering';
import { StripeNotices } from './stripe-notices';

export type StripePaymentsUnderTest = {
  payments: Payments;
  accountId: PaymentAccountId;
  customer(email: string): Customer;
  refundOf(paymentId: PaymentId): Promise<RefundId>;
  notices: StripeNotices;
};

export function stripePaymentNoticesContract(name: string, create: () => StripePaymentsUnderTest | Promise<StripePaymentsUnderTest>): void {
  describe(`Stripe payment notices contract: ${name}`, () => {
    it('raises a payment succeeded on the account once a hold is captured', async () => {
      const { payments, accountId, customer, notices } = await create();
      const checkoutId = await customer('marie@example.test').pays(await payments.startCheckout(accountId, aCheckout()));
      const { order } = await payments.completedCheckout(accountId, checkoutId);

      await payments.capture(accountId, order.paymentId);

      expect(await notices.of('v1.payment_intent.succeeded', order.paymentId.value())).toEqual({
        type: 'v1.payment_intent.succeeded',
        context: accountId.value(),
        relatedObject: order.paymentId.value(),
      });
    });

    it('raises a payment canceled on the account once a hold is released', async () => {
      const { payments, accountId, customer, notices } = await create();
      const checkoutId = await customer('marie@example.test').pays(await payments.startCheckout(accountId, aCheckout()));
      const { order } = await payments.completedCheckout(accountId, checkoutId);

      await payments.release(accountId, order.paymentId);

      expect(await notices.of('v1.payment_intent.canceled', order.paymentId.value())).toEqual({
        type: 'v1.payment_intent.canceled',
        context: accountId.value(),
        relatedObject: order.paymentId.value(),
      });
    });

    it('raises a refund created on the account once a payment is refunded', async () => {
      const { payments, accountId, customer, refundOf, notices } = await create();
      const checkoutId = await customer('marie@example.test').pays(await payments.startCheckout(accountId, aCheckout()));
      const { order } = await payments.completedCheckout(accountId, checkoutId);
      await payments.capture(accountId, order.paymentId);

      await payments.refund(accountId, order.paymentId);

      const refundId = (await refundOf(order.paymentId)).value();
      expect(await notices.of('v1.refund.created', refundId)).toEqual({ type: 'v1.refund.created', context: accountId.value(), relatedObject: refundId });
    });

    it('raises a checkout session completed on the account once the customer pays', async () => {
      const { payments, accountId, customer, notices } = await create();

      const checkoutId = await customer('marie@example.test').pays(await payments.startCheckout(accountId, aCheckout()));

      expect(await notices.of('v1.checkout.session.completed', checkoutId.value())).toEqual({
        type: 'v1.checkout.session.completed',
        context: accountId.value(),
        relatedObject: checkoutId.value(),
      });
    });
  });
}
