import { Instant, Url } from '@market-miam/common';
import { AcceptedTermsOfSale, Amount, CustomerName, DisputeId, HeldOrder, OrderId, OrderLine, PaymentId, RefundId, VendorMarketDay } from '../order';
import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { CheckoutId } from './checkout-id';

export type CompletedCheckout = {
  marketDay: VendorMarketDay;
  order: HeldOrder;
};

export type PaidOrder = {
  marketDay: VendorMarketDay;
  orderId: OrderId;
};

export type RefundState = 'pending' | 'refunded' | 'failed' | 'cancelled';

export type IssuedRefund = {
  payment: PaymentId;
  amount: Amount;
  state: RefundState;
};

export type DisputeState = 'open' | 'won' | 'lost' | 'inquiryClosed';

export type RaisedDispute = {
  payment: PaymentId;
  amount: Amount;
  state: DisputeState;
};

export type Capture = 'captured' | 'declined';

export type Checkout = {
  orderId: OrderId;
  marketDay: VendorMarketDay;
  lines: OrderLine[];
  expiresAt: Instant;
  acceptedTermsOfSale: AcceptedTermsOfSale;
  customerName: CustomerName;
  successAddress: Url;
  cancelAddress: Url;
};

export abstract class Payments {
  abstract startCheckout(accountId: PaymentAccountId, checkout: Checkout): Promise<Url>;
  abstract completedCheckout(accountId: PaymentAccountId, checkoutId: CheckoutId): Promise<CompletedCheckout>;
  abstract capture(accountId: PaymentAccountId, paymentId: PaymentId): Promise<Capture>;
  abstract release(accountId: PaymentAccountId, paymentId: PaymentId): Promise<void>;
  abstract refund(accountId: PaymentAccountId, paymentId: PaymentId): Promise<void>;
  abstract orderOf(accountId: PaymentAccountId, paymentId: PaymentId): Promise<PaidOrder>;
  abstract amountTaken(accountId: PaymentAccountId, paymentId: PaymentId): Promise<Amount>;
  abstract issuedRefund(accountId: PaymentAccountId, refundId: RefundId): Promise<IssuedRefund>;
  abstract raisedDispute(accountId: PaymentAccountId, disputeId: DisputeId): Promise<RaisedDispute>;
}
