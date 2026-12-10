import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { OrderLine } from './order-line';
import { OrderId } from './order-id';

export type RequestedOrder = {
  orderId: OrderId;
  lines: OrderLine[];
  paymentId: string;
  accountId: PaymentAccountId;
  acceptedTermsOfSale: string;
  customerName?: string;
  customerEmail: string;
};
