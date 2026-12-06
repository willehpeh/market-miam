import { INestApplication } from '@nestjs/common';
import { InMemoryPaymentAccounts, InMemoryPayments } from '@market-miam/ordering';
import { VendorApi } from '../testing/vendor-api';
import { openForOrders } from './open-for-orders';
import { planTuesday, TUESDAY } from './tuesday-at-belleville';

export const lines = [
  { dishId: 'item-1', name: 'Bœuf bourguignon', quantity: 2, unitPrice: 1300 },
  { dishId: 'item-2', name: 'Pizza', variant: 'Pepperoni', quantity: 1, unitPrice: 1200 },
];

export async function holdAnOrderToday(
  app: INestApplication,
  vendor: VendorApi,
  { payments, paymentAccounts }: { payments: InMemoryPayments; paymentAccounts: InMemoryPaymentAccounts },
): Promise<string> {
  const accountId = await openForOrders(app, vendor, paymentAccounts);
  await planTuesday(app, vendor);
  payments.complete('cs_test_1', {
    vendorId: 'acme-bakery',
    order: { orderId: 'order-1', marketId: 'market-1', date: TUESDAY, lines, paymentId: 'pi_test_1' },
  });
  return accountId;
}
