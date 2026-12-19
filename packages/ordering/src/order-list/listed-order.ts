import { Instant } from '@market-miam/common';
import { ListedOrderLine, OrderPlaced, OrderState } from '../order';

export type ListedOrderTimes = Pick<ListedOrder, 'acceptedAt' | 'cancelledAt' | 'collectedAt'>;

export class ListedOrder {
  readonly orderId: string;
  readonly number: number;
  readonly lines: ListedOrderLine[];
  readonly total: number;
  readonly receivedAt: string;
  readonly answerBy: string;
  readonly acceptedAt?: string;
  readonly cancelledAt?: string;
  readonly collectedAt?: string;
  readonly customerName?: string;
  readonly state: OrderState = 'awaiting-answer';

  constructor(placedOrder: OrderPlaced['payload']) {
    this.orderId = placedOrder.orderId;
    this.number = placedOrder.number;
    this.lines = placedOrder.lines.map((line) => new ListedOrderLine(line));
    this.total = placedOrder.lines.reduce((total, line) => total + line.quantity * line.unitPrice, 0);
    this.receivedAt = new Instant(placedOrder.placedAt).inParis().time().value();
    this.answerBy = new Instant(placedOrder.answerBy).inParis().time().value();
    this.customerName = placedOrder.customerName;
  }
}
