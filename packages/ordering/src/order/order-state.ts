import { OrderClosure } from './order-closed.error';

export type Collected = 'collected' | 'collected-without-code';

export type OrderState = 'awaiting-answer' | 'accepted' | 'paid' | 'not-collected' | Collected | OrderClosure;
