import { Instant } from '@market-miam/common';
import { OrderLine, OrderPlaced } from '../order';

export class ListedOrderLine {
  readonly name: string;
  readonly quantity: number;

  constructor(line: OrderLine) {
    this.name = `${line.name}${line.variant === undefined ? '' : ` · ${line.variant}`}`;
    this.quantity = line.quantity;
  }
}

export class ListedOrder {
  readonly number: number;
  readonly lines: ListedOrderLine[];
  readonly total: number;
  readonly receivedAt: string;
  readonly status = 'awaiting-answer' as const;

  constructor(placed: OrderPlaced['payload']) {
    this.number = placed.number;
    this.lines = placed.lines.map((line) => new ListedOrderLine(line));
    this.total = placed.lines.reduce((total, line) => total + line.quantity * line.unitPrice, 0);
    this.receivedAt = new Instant(placed.placedAt).inParis().time().value();
  }
}
