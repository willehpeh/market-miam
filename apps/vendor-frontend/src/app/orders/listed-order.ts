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
}

export class ListedOrder {
  constructor(private readonly view: ListedOrderView) {}

  number(): number {
    return this.view.number;
  }

  lines(): ListedOrderLineView[] {
    return this.view.lines;
  }

  total(): string {
    return Euros.ofCents(this.view.total).label();
  }

  receivedAt(): string {
    return formatTime(this.view.receivedAt);
  }
}
