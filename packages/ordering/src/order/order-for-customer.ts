export type OrderForCustomer =
  | { state: 'awaiting-answer' | 'accepted' }
  | { state: 'paid' | 'not-collected'; code: string };
