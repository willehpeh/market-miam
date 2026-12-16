export type Collection = 'collected' | 'collected-without-code';

export type OrderForCustomer =
  | { state: 'awaiting-answer' | 'accepted' | Collection }
  | { state: 'paid' | 'not-collected'; code: string };
