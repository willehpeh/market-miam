import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { VendorApi } from '../testing/vendor-api';
import { openForOrders } from './open-for-orders';
import { planTuesday, TUESDAY } from './tuesday-at-belleville';

export const lines = [
  { dishId: 'item-1', name: 'Bœuf bourguignon', quantity: 2, unitPrice: 1300 },
  { dishId: 'item-2', variantId: 'Pepperoni', name: 'Pizza', variant: 'Pepperoni', quantity: 1, unitPrice: 1200 },
];

export const acceptedTermsOfSale = '3e7a9c1f5b2d8e4a6c0f1b3d5e7a9c2f4b6d8e0a1c3f5b7d9e2a4c6f8b0d1e3a';

export const customerEmail = 'customer@example.test';

export async function holdAnOrderToday(
  app: INestApplication,
  vendor: VendorApi,
  { payments, paymentAccounts, customerName }: { payments: InMemoryPayments; paymentAccounts: InMemoryPaymentAccounts; customerName?: string },
): Promise<string> {
  const accountId = await openForOrders(app, vendor, paymentAccounts);
  await planTuesday(app, vendor);
  payments.complete('cs_test_1', {
    vendorId: 'acme-bakery',
    order: { orderId: 'order-1', marketId: 'market-1', date: TUESDAY, lines, paymentId: 'pi_test_1', acceptedTermsOfSale, customerEmail, customerName },
  });
  return accountId;
}
