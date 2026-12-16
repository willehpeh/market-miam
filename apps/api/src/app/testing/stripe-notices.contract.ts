import { describe, expect, it } from 'vitest';
import { aCheckout, Customer } from '@market-miam/testing';
import { PaymentAccountId, Payments } from '@market-miam/ordering';
import { StripeNotices } from './stripe-notices';

export type StripeUnderTest = {
  payments: Payments;
  accountId: PaymentAccountId;
  customer(email: string): Customer;
  notices: StripeNotices;
};

export function stripeNoticesContract(name: string, create: () => StripeUnderTest | Promise<StripeUnderTest>): void {
  describe(`Stripe notices contract: ${name}`, () => {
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
  });
}
