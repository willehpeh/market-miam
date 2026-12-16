import { OrderState } from './order-state';
import { RefusalReason } from './refusal-reason';

export type OrderForCustomer =
  | { state: OrderState }
  | { state: 'paid' | 'not-collected'; code: string }
  | { state: 'not-placed'; reason: RefusalReason };
