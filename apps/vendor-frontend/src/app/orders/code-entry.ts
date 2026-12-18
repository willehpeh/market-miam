import { ListedOrderLineView } from './listed-order';

export type CodeAnswer =
  | { outcome: 'collected' | 'already-collected' | 'refunded' | 'disputed' | 'forfeited'; order: { number: number; lines: ListedOrderLineView[] } }
  | { outcome: 'unmatched' | 'too-many' | 'unsent' };

export type CodeEntry = { code: string } & CodeAnswer;
