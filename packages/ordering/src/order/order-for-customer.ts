import { OrderState } from './order-state';
import { RefusalReason } from './refusal-reason';

type StateWithCode = 'paid' | 'not-collected';

export type OrderForCustomer =
  | { state: Exclude<OrderState, StateWithCode> }
  | { state: StateWithCode; code?: string }
  | { state: 'not-placed'; reason: RefusalReason };
