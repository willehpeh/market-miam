import { OrderLine } from './order-line';

export type RequestedOrder = {
  orderId: string;
  marketId: string;
  date: string;
  lines: OrderLine[];
  paymentId: string;
  acceptedTermsOfSale: string;
};
