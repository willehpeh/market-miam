import { describe, expect, it } from 'vitest';
import { Email, Instant, Url } from '@market-miam/common';
import { AcceptedTermsOfSale, Checkout, CheckoutId, CustomerName, OrderId, OrderLine, PaymentAccountId, PaymentId, Payments, VendorMarketDay } from '@market-miam/ordering';

export interface Customer {
  pays(address: Url): Promise<CheckoutId>;
}

export type PaymentsUnderTest = {
  payments: Payments;
  accountId: PaymentAccountId;
  customer(email: string): Customer;
};

const CHECKOUT: Checkout = {
  orderId: new OrderId('order-1'),
  marketDay: VendorMarketDay.from({ vendorId: 'vendor-1', marketId: 'market-1', date: '2026-12-12' }),
  lines: [
    OrderLine.from({ dishId: 'dish-1', name: 'Bœuf bourguignon', quantity: 2, unitPrice: 1250 }),
    OrderLine.from({ dishId: 'dish-2', name: 'Tarte', variant: 'Petite', quantity: 1, unitPrice: 650 }),
  ],
  expiresAt: new Instant('2026-12-12T11:30:00.000Z'),
  customerName: new CustomerName(undefined),
  acceptedTermsOfSale: new AcceptedTermsOfSale('9a1f3c5e7b2d4f6a8c0e1b3d5f7a9c2e4b6d8f0a1c3e5b7d9f2a4c6e8b0d1f3a'),
};

export function paymentsContract(name: string, create: () => PaymentsUnderTest | Promise<PaymentsUnderTest>): void {
  describe(`Payments contract: ${name}`, () => {
    it('reads back a paid checkout as the order it was started for', async () => {
      const { payments, accountId, customer } = await create();
      const address = await payments.startCheckout(accountId, CHECKOUT);

      const checkoutId = await customer('marie@example.test').pays(address);

      expect(await payments.completedCheckout(accountId, checkoutId)).toStrictEqual({
        marketDay: CHECKOUT.marketDay,
        order: {
          orderId: CHECKOUT.orderId,
          lines: CHECKOUT.lines,
          paymentId: expect.any(PaymentId),
          accountId,
          acceptedTermsOfSale: CHECKOUT.acceptedTermsOfSale,
          customerName: CHECKOUT.customerName,
          customerEmail: new Email('marie@example.test'),
        },
      });
    });

    it("carries the customer's name to the paid order", async () => {
      const { payments, accountId, customer } = await create();
      const address = await payments.startCheckout(accountId, { ...CHECKOUT, customerName: new CustomerName('Marie') });

      const checkoutId = await customer('marie@example.test').pays(address);

      expect(await payments.completedCheckout(accountId, checkoutId)).toMatchObject({ order: { customerName: new CustomerName('Marie') } });
    });

    it("carries each line's VAT rate to the paid order", async () => {
      const { payments, accountId, customer } = await create();
      const lines = [
        OrderLine.from({ dishId: 'dish-1', name: 'Bœuf bourguignon', quantity: 2, unitPrice: 1250, vatBasisPoints: 1000 }),
        OrderLine.from({ dishId: 'dish-2', name: 'Limonade', quantity: 1, unitPrice: 350, vatBasisPoints: 550 }),
      ];
      const address = await payments.startCheckout(accountId, { ...CHECKOUT, lines });

      const checkoutId = await customer('marie@example.test').pays(address);

      expect(await payments.completedCheckout(accountId, checkoutId)).toMatchObject({ order: { lines } });
    });
  });
}
