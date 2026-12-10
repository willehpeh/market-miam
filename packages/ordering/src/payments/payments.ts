import { Instant, Url } from '@market-miam/common';
import { RequestedOrder, OrderLine, VendorMarketDay } from '../order';
import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { CheckoutId } from './checkout-id';

export type CompletedCheckout = {
  marketDay: VendorMarketDay;
  order: RequestedOrder;
};

export type Checkout = {
  orderId: string;
  marketDay: VendorMarketDay;
  lines: OrderLine[];
  expiresAt: Instant;
  acceptedTermsOfSale: string;
  customerName?: string;
};

export abstract class Payments {
  abstract startCheckout(accountId: PaymentAccountId, checkout: Checkout): Promise<Url>;
  abstract completedCheckout(accountId: PaymentAccountId, checkoutId: CheckoutId): Promise<CompletedCheckout>;
}
