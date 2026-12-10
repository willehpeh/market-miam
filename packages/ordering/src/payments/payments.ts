import { RequestedOrder, OrderLine } from '../order';
import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { CheckoutId } from './checkout-id';

export type CompletedCheckout = {
  vendorId: string;
  order: RequestedOrder;
};

export type Checkout = {
  orderId: string;
  vendorId: string;
  marketId: string;
  date: string;
  lines: OrderLine[];
  expiresAt: string;
  acceptedTermsOfSale: string;
  customerName?: string;
};

export abstract class Payments {
  abstract startCheckout(accountId: PaymentAccountId, checkout: Checkout): Promise<string>;
  abstract completedCheckout(accountId: PaymentAccountId, checkoutId: CheckoutId): Promise<CompletedCheckout>;
}
