export type OrderForCustomer =
  | { state: 'awaiting-answer' | 'accepted' }
  | { state: 'paid'; code: string };
