import { formatTime } from '../core/french-date';
import { Euros } from '../core/euros';

export interface ListedOrderView {
  number: number;
  lines: { name: string; quantity: number }[];
  total: number;
  receivedAt: string;
}

export class ListedOrder {
  constructor(private readonly view: ListedOrderView) {}

  number(): number {
    return this.view.number;
  }

  lines(): ListedOrderView['lines'] {
    return this.view.lines;
  }

  total(): string {
    return Euros.ofCents(this.view.total).label();
  }

  receivedAt(): string {
    return formatTime(this.view.receivedAt);
  }
}
