import { RequestedOrder, OrderLine } from '../order';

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
  abstract startCheckout(accountId: string, checkout: Checkout): Promise<string>;
  abstract completedCheckout(checkoutId: string, accountId: string): Promise<CompletedCheckout>;
}
