import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { AcceptedTermsOfSale } from './accepted-terms-of-sale';
import { OrderLine } from './order-line';
import { OrderId } from './order-id';
import { PaymentId } from '../payments/payment-id';

export type RequestedOrder = {
  orderId: OrderId;
  lines: OrderLine[];
  paymentId: PaymentId;
  accountId: PaymentAccountId;
  acceptedTermsOfSale: AcceptedTermsOfSale;
  customerName?: string;
  customerEmail: string;
};
