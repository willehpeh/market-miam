import { Instant, Url } from '@market-miam/common';
import { AcceptedTermsOfSale, CustomerName, RequestedOrder, OrderId, OrderLine, VendorMarketDay } from '../order';
import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { CheckoutId } from './checkout-id';

export type CompletedCheckout = {
  marketDay: VendorMarketDay;
  order: RequestedOrder;
};

export type Checkout = {
  orderId: OrderId;
  marketDay: VendorMarketDay;
  lines: OrderLine[];
  expiresAt: Instant;
  acceptedTermsOfSale: AcceptedTermsOfSale;
  customerName: CustomerName;
};

export abstract class Payments {
  abstract startCheckout(accountId: PaymentAccountId, checkout: Checkout): Promise<Url>;
  abstract completedCheckout(accountId: PaymentAccountId, checkoutId: CheckoutId): Promise<CompletedCheckout>;
}
