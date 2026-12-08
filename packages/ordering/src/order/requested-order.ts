import { OrderLine } from './order-line';

export type RequestedOrder = {
  orderId: string;
  marketId: string;
  date: string;
  lines: OrderLine[];
  paymentId: string;
  accountId: string;
  acceptedTermsOfSale: string;
  customerName?: string;
  customerEmail: string;
};
