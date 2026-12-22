import { ListedOrderLineView } from './listed-order';

export type FoundOrder = { number: number; customerName?: string; lines: ListedOrderLineView[] };

export type CodeAnswer =
  | { outcome: 'collected' | 'already-collected' | 'refunded' | 'disputed' | 'forfeited'; order: FoundOrder }
  | { outcome: 'unmatched' | 'too-many' | 'unsent' };

export type CodeEntry = { code: string } & CodeAnswer;

export class AnsweredCode {
  constructor(private readonly entry: CodeEntry) {}

  outcome(): CodeEntry['outcome'] {
    return this.entry.outcome;
  }

  order(): FoundOrder | undefined {
    return 'order' in this.entry ? this.entry.order : undefined;
  }

  orderToHandOver(): FoundOrder | undefined {
    return this.entry.outcome === 'collected' ? this.entry.order : undefined;
  }

  keepsDigits(): boolean {
    return this.order() === undefined;
  }
}
