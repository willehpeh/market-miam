import { OrderClosure } from './order-closed.error';

export type Collection = 'collected' | 'collected-without-code';

export type OrderForCustomer =
  | { state: 'awaiting-answer' | 'accepted' | Collection | OrderClosure }
  | { state: 'paid' | 'not-collected'; code: string };
