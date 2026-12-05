import { OrderLine } from '../order';

export type ListedOrder = {
  number: number;
  lines: OrderLine[];
  receivedAt: string;
  status: 'awaiting-answer';
};
