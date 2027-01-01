import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Email, Instant, Url } from '@market-miam/common';
import { AcceptedTermsOfSale, Amount, CaptureRefusedError, Checkout, CheckoutId, CustomerName, DisputeId, OrderId, OrderLine, PaymentAccountId, PaymentId, PaymentNotTakenError, Payments, RefundId, RefundRefusedError, ReleaseRefusedError, VendorMarketDay } from '@market-miam/ordering';

export interface Customer {
  pays(address: Url): Promise<CheckoutId>;
  paysThenDisputes(address: Url): Promise<CheckoutId>;
  landsAfterPaying(address: Url): Promise<string | undefined>;
  goesBackFrom(address: Url): Promise<string | undefined>;
}

export type PaymentsUnderTest = {
  payments: Payments;
  accountId: PaymentAccountId;
  customer(email: string): Customer;
  refundOf(paymentId: PaymentId): Promise<RefundId>;
  disputeOf(paymentId: PaymentId): Promise<DisputeId>;
};

export function aCheckout(): Checkout {
  return {
    orderId: new OrderId(randomUUID()),
    marketDay: VendorMarketDay.from({ vendorId: 'vendor-1', marketId: 'market-1', date: '2026-12-12' }),
    lines: [
      OrderLine.from({ dishId: 'dish-1', name: 'Bœuf bourguignon', quantity: 2, unitPrice: 1250 }),
      OrderLine.from({ dishId: 'dish-2', variantId: 'petite-id', name: 'Tarte', variant: 'Petite', quantity: 1, unitPrice: 650 }),
    ],
    expiresAt: new Instant(new Date(Date.now() + 31 * 60_000).toISOString()),
    customerName: new CustomerName(undefined),
    acceptedTermsOfSale: new AcceptedTermsOfSale('9a1f3c5e7b2d4f6a8c0e1b3d5f7a9c2e4b6d8f0a1c3e5b7d9f2a4c6e8b0d1f3a'),
    successAddress: new Url('https://acme-bakery.marketmiam.test/commande'),
    cancelAddress: new Url('https://acme-bakery.marketmiam.test/panier'),
  };
}

export function paymentsContract(name: string, create: () => PaymentsUnderTest | Promise<PaymentsUnderTest>): void {
  describe(`Payments contract: ${name}`, () => {
    it('reads back a checkout whose card is held as the order it was started for', async () => {
      const { payments, accountId, customer } = await create();
      const checkout = aCheckout();
      const address = await payments.startCheckout(accountId, checkout);

      const checkoutId = await customer('marie@example.test').pays(address);

      expect(await payments.completedCheckout(accountId, checkoutId)).toStrictEqual({
        marketDay: checkout.marketDay,
        order: {
          orderId: checkout.orderId,
          lines: checkout.lines,
          paymentId: expect.any(PaymentId),
          accountId,
          acceptedTermsOfSale: checkout.acceptedTermsOfSale,
          customerName: checkout.customerName,
          customerEmail: new Email('marie@example.test'),
        },
      });
    });

    it('reads a held payment’s order as the market day and order its checkout was started for', async () => {
      const { payments, accountId, customer } = await create();
      const checkout = aCheckout();
      const checkoutId = await customer('marie@example.test').pays(await payments.startCheckout(accountId, checkout));
      const { order } = await payments.completedCheckout(accountId, checkoutId);

      expect(await payments.orderOf(accountId, order.paymentId)).toStrictEqual({ marketDay: checkout.marketDay, orderId: checkout.orderId });
    });

    it('answers the amount taken from a captured payment as its checkout’s total', async () => {
      const { payments, accountId, customer } = await create();
      const checkoutId = await customer('marie@example.test').pays(await payments.startCheckout(accountId, aCheckout()));
      const { order } = await payments.completedCheckout(accountId, checkoutId);

      await payments.capture(accountId, order.paymentId);

      expect(await payments.amountTaken(accountId, order.paymentId)).toStrictEqual(new Amount(3150));
    });

    it('refuses the amount taken of a payment only held', async () => {
      const { payments, accountId, customer } = await create();
      const checkoutId = await customer('marie@example.test').pays(await payments.startCheckout(accountId, aCheckout()));
      const { order } = await payments.completedCheckout(accountId, checkoutId);

      await expect(payments.amountTaken(accountId, order.paymentId)).rejects.toThrow(PaymentNotTakenError);
    });

    it('refuses to capture a hold already released, and takes nothing', async () => {
      const { payments, accountId, customer } = await create();
      const checkoutId = await customer('marie@example.test').pays(await payments.startCheckout(accountId, aCheckout()));
      const { order } = await payments.completedCheckout(accountId, checkoutId);
      await payments.release(accountId, order.paymentId);

      await expect(payments.capture(accountId, order.paymentId)).rejects.toThrow(CaptureRefusedError);

      await expect(payments.amountTaken(accountId, order.paymentId)).rejects.toThrow(PaymentNotTakenError);
    });

    it('refuses to release a payment already taken, and keeps it', async () => {
      const { payments, accountId, customer } = await create();
      const checkoutId = await customer('marie@example.test').pays(await payments.startCheckout(accountId, aCheckout()));
      const { order } = await payments.completedCheckout(accountId, checkoutId);
      await payments.capture(accountId, order.paymentId);

      await expect(payments.release(accountId, order.paymentId)).rejects.toThrow(ReleaseRefusedError);

      expect(await payments.amountTaken(accountId, order.paymentId)).toStrictEqual(new Amount(3150));
    });

    it('answers a payment as captured when captured again, as a processor repeating its event does, and keeps it taken', async () => {
      const { payments, accountId, customer } = await create();
      const checkoutId = await customer('marie@example.test').pays(await payments.startCheckout(accountId, aCheckout()));
      const { order } = await payments.completedCheckout(accountId, checkoutId);
      expect(await payments.capture(accountId, order.paymentId)).toBe('captured');

      expect(await payments.capture(accountId, order.paymentId)).toBe('captured');

      expect(await payments.amountTaken(accountId, order.paymentId)).toStrictEqual(new Amount(3150));
    });

    it('keeps a hold released when released again, without throwing', async () => {
      const { payments, accountId, customer } = await create();
      const checkoutId = await customer('marie@example.test').pays(await payments.startCheckout(accountId, aCheckout()));
      const { order } = await payments.completedCheckout(accountId, checkoutId);
      await payments.release(accountId, order.paymentId);

      await payments.release(accountId, order.paymentId);

      await expect(payments.amountTaken(accountId, order.paymentId)).rejects.toThrow(PaymentNotTakenError);
    });

    it('reads a refund issued as refunded, for the payment’s whole amount', async () => {
      const { payments, accountId, customer, refundOf } = await create();
      const checkoutId = await customer('marie@example.test').pays(await payments.startCheckout(accountId, aCheckout()));
      const { order } = await payments.completedCheckout(accountId, checkoutId);
      await payments.capture(accountId, order.paymentId);

      await payments.refund(accountId, order.paymentId);

      expect(await payments.issuedRefund(accountId, await refundOf(order.paymentId))).toStrictEqual({
        payment: order.paymentId,
        amount: new Amount(3150),
        state: 'refunded',
      });
    });

    it('keeps a payment refunded when refunded again, without throwing', async () => {
      const { payments, accountId, customer, refundOf } = await create();
      const checkoutId = await customer('marie@example.test').pays(await payments.startCheckout(accountId, aCheckout()));
      const { order } = await payments.completedCheckout(accountId, checkoutId);
      await payments.capture(accountId, order.paymentId);
      await payments.refund(accountId, order.paymentId);

      await payments.refund(accountId, order.paymentId);

      expect(await payments.issuedRefund(accountId, await refundOf(order.paymentId))).toMatchObject({ amount: new Amount(3150), state: 'refunded' });
    });

    it('refunds a payment once it is taken, after a refund refused while it was only held', async () => {
      const { payments, accountId, customer, refundOf } = await create();
      const checkoutId = await customer('marie@example.test').pays(await payments.startCheckout(accountId, aCheckout()));
      const { order } = await payments.completedCheckout(accountId, checkoutId);
      await expect(payments.refund(accountId, order.paymentId)).rejects.toThrow(RefundRefusedError);
      await payments.capture(accountId, order.paymentId);

      await payments.refund(accountId, order.paymentId);

      expect(await payments.issuedRefund(accountId, await refundOf(order.paymentId))).toMatchObject({ amount: new Amount(3150), state: 'refunded' });
    });

    it('reads a dispute raised after capture as open, for the payment’s whole amount', async () => {
      const { payments, accountId, customer, disputeOf } = await create();
      const checkoutId = await customer('marie@example.test').paysThenDisputes(await payments.startCheckout(accountId, aCheckout()));
      const { order } = await payments.completedCheckout(accountId, checkoutId);

      await payments.capture(accountId, order.paymentId);

      expect(await payments.raisedDispute(accountId, await disputeOf(order.paymentId))).toStrictEqual({
        payment: order.paymentId,
        amount: new Amount(3150),
        state: 'open',
      });
    });

    it('sends a customer whose card is held to the checkout’s success address', async () => {
      const { payments, accountId, customer } = await create();
      const checkout = aCheckout();
      const address = await payments.startCheckout(accountId, checkout);

      expect(await customer('marie@example.test').landsAfterPaying(address)).toBe(checkout.successAddress.value());
    });

    it('sends a customer who goes back from the page without paying to the checkout’s cancel address', async () => {
      const { payments, accountId, customer } = await create();
      const checkout = aCheckout();
      const address = await payments.startCheckout(accountId, checkout);

      expect(await customer('marie@example.test').goesBackFrom(address)).toBe(checkout.cancelAddress.value());
    });

    it("carries the customer's name to the held order", async () => {
      const { payments, accountId, customer } = await create();
      const address = await payments.startCheckout(accountId, { ...aCheckout(), customerName: new CustomerName('Marie') });

      const checkoutId = await customer('marie@example.test').pays(address);

      expect(await payments.completedCheckout(accountId, checkoutId)).toMatchObject({ order: { customerName: new CustomerName('Marie') } });
    });

    it("carries each line's VAT rate to the held order", async () => {
      const { payments, accountId, customer } = await create();
      const lines = [
        OrderLine.from({ dishId: 'dish-1', name: 'Bœuf bourguignon', quantity: 2, unitPrice: 1250, vatBasisPoints: 1000 }),
        OrderLine.from({ dishId: 'dish-2', name: 'Limonade', quantity: 1, unitPrice: 350, vatBasisPoints: 550 }),
      ];
      const address = await payments.startCheckout(accountId, { ...aCheckout(), lines });

      const checkoutId = await customer('marie@example.test').pays(address);

      expect(await payments.completedCheckout(accountId, checkoutId)).toMatchObject({ order: { lines } });
    });
  });
}
