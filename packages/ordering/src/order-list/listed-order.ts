import { Instant } from '@market-miam/common';
import { Collected, OrderClosure, OrderLineSnapshot, OrderPlaced } from '../order';

export type ListedOrderState = 'awaiting-answer' | 'accepted' | 'paid' | 'not-collected' | Collected | OrderClosure;

export class ListedOrderLine {
  readonly name: string;
  readonly quantity: number;

  constructor(line: OrderLineSnapshot) {
    this.name = `${line.name}${line.variant === undefined ? '' : ` · ${line.variant}`}`;
    this.quantity = line.quantity;
  }
}

export class ListedOrder {
  readonly orderId: string;
  readonly number: number;
  readonly lines: ListedOrderLine[];
  readonly total: number;
  readonly receivedAt: string;
  readonly customerName?: string;
  readonly state: ListedOrderState = 'awaiting-answer';

  constructor(placedOrder: OrderPlaced['payload']) {
    this.orderId = placedOrder.orderId;
    this.number = placedOrder.number;
    this.lines = placedOrder.lines.map((line) => new ListedOrderLine(line));
    this.total = placedOrder.lines.reduce((total, line) => total + line.quantity * line.unitPrice, 0);
    this.receivedAt = new Instant(placedOrder.placedAt).inParis().time().value();
    this.customerName = placedOrder.customerName;
  }
}
