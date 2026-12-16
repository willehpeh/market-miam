import { OrderClosure } from './order-closed.error';
import { RefusalReason } from './refusal-reason';

export type Collected = 'collected' | 'collected-without-code';

export type OrderForCustomer =
  | { state: 'awaiting-answer' | 'accepted' | 'paid' | 'not-collected' | Collected | OrderClosure }
  | { state: 'paid' | 'not-collected'; code: string }
  | { state: 'not-placed'; reason: RefusalReason };
