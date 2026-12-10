import { PaymentAccountId } from '../payment-accounts/payment-account-id';
import { OrderLine } from './order-line';

export type RequestedOrder = {
  orderId: string;
  lines: OrderLine[];
  paymentId: string;
  accountId: PaymentAccountId;
  acceptedTermsOfSale: string;
  customerName?: string;
  customerEmail: string;
};
