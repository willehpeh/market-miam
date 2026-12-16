import { formatTime } from '../core/french-date';
import { Euros } from '../core/euros';

export interface ListedOrderLineView {
  name: string;
  quantity: number;
}

export interface ListedOrderView {
  number: number;
  lines: ListedOrderLineView[];
  total: number;
  receivedAt: string;
  customerName?: string;
  state: string;
}

export class ListedOrder {
  constructor(private readonly view: ListedOrderView) {}

  number(): number {
    return this.view.number;
  }

  lines(): ListedOrderLineView[] {
    return this.view.lines;
  }

  total(): Euros {
    return Euros.ofCents(this.view.total);
  }

  receivedAt(): string {
    return formatTime(this.view.receivedAt);
  }

  customerName(): string | undefined {
    return this.view.customerName;
  }

  awaitsAnswer(): boolean {
    return this.view.state === 'awaiting-answer';
  }

  awaitsHandOver(): boolean {
    return ['accepted', 'paid'].includes(this.view.state);
  }
}
