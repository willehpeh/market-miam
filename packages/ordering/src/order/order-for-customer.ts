import { OrderState } from './order-state';
import { RefusalReason } from './refusal-reason';

type StateWithCode = 'paid' | 'not-collected';

export type CustomerLine = { name: string; variant?: string; quantity: number; total: number };

export type OrderContents = { lines: CustomerLine[]; total: number };

export type OrderForCustomer =
  | ({ state: Exclude<OrderState, StateWithCode> } & Partial<OrderContents>)
  | { state: StateWithCode; code?: string }
  | { state: 'not-placed'; reason: RefusalReason };
