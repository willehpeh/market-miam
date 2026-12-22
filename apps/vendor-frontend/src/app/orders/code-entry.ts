import { ListedOrderLineView } from './listed-order';

export type FoundOrder = { number: number; customerName?: string; lines: ListedOrderLineView[] };

export type OutcomeWithAnOrder = 'collected' | 'already-collected' | 'refunded' | 'disputed' | 'forfeited';

export type CodeAnswer =
  | { outcome: OutcomeWithAnOrder; order: FoundOrder }
  | { outcome: 'unmatched' | 'too-many' | 'unsent' };

export type CodeEntry = { code: string } & CodeAnswer;

export type FoundByCode = { outcome: OutcomeWithAnOrder; order: FoundOrder };

export class AnsweredCode {
  constructor(private readonly entry: CodeEntry) {}

  outcome(): CodeEntry['outcome'] {
    return this.entry.outcome;
  }

  found(): FoundByCode | undefined {
    return 'order' in this.entry ? { outcome: this.entry.outcome, order: this.entry.order } : undefined;
  }

  keepsDigits(): boolean {
    return this.found() === undefined;
  }
}
