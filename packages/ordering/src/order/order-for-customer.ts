import { OrderClosure } from './order-closed.error';
import { RefusalReason } from './refusal-reason';

export type Collection = 'collected' | 'collected-without-code';

export type OrderForCustomer =
  | { state: 'awaiting-answer' | 'accepted' | 'paid' | 'not-collected' | Collection | OrderClosure }
  | { state: 'paid' | 'not-collected'; code: string }
  | { state: 'not-placed'; reason: RefusalReason };
