import { OrderState } from './order-state';
import { RefusalReason } from './refusal-reason';

type StateWithCode = 'paid' | 'not-collected';

export type RanOut = { name: string; variant?: string };

export type OrderProgress =
  | { state: Exclude<OrderState, StateWithCode | 'awaiting-answer' | 'refused'> }
  | { state: 'refused'; soldOut?: RanOut }
  | { state: 'awaiting-answer'; answerBy: string; minutesToAnswer: number }
  | { state: StateWithCode; code?: string };

export type CustomerLine = { name: string; variant?: string; quantity: number; total: number };

export type OrderContents = { lines: CustomerLine[]; total: number };

export type OrderForCustomer = (OrderProgress & OrderContents) | { state: 'not-placed'; reason: RefusalReason };
