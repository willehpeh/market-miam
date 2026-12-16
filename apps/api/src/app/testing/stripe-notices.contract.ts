import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Url } from '@market-miam/common';
import { aCheckout, Customer } from '@market-miam/testing';
import { AccountToken, PaymentAccountId, PaymentAccounts, PaymentId, Payments, RefundId, RegistrationId } from '@market-miam/ordering';
import { StripeNotices } from './stripe-notices';

export type StripePaymentsUnderTest = {
  payments: Payments;
  accountId: PaymentAccountId;
  customer(email: string): Customer;
  refundOf(paymentId: PaymentId): Promise<RefundId>;
  notices: StripeNotices;
};

export type StripeAccountsUnderTest = {
  accounts: PaymentAccounts;
  newAccountToken(): Promise<string>;
  accountsMadeFor(registrationId: string): Promise<string[]>;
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

export function stripeAccountNoticesContract(name: string, create: () => StripeAccountsUnderTest | Promise<StripeAccountsUnderTest>): void {
  describe(`Stripe account notices contract: ${name}`, () => {
    it('raises an account created on the platform once an account is made for a registration', async () => {
      const { accounts, newAccountToken, accountsMadeFor, notices } = await create();
      const registrationId = `registration-${randomUUID()}`;

      await accounts.createFor({
        vendorId: 'vendor-1',
        registrationId: new RegistrationId(registrationId),
        accountToken: new AccountToken(await newAccountToken()),
        businessUrl: new Url('https://chez-sonde.marketmiam.test/'),
      });

      const [accountId] = await accountsMadeFor(registrationId);
      expect(await notices.of('v2.core.account.created', accountId)).toEqual({ type: 'v2.core.account.created', relatedObject: accountId });
    });
  });
}
