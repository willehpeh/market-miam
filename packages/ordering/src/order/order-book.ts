import { Aggregate } from '@market-miam/event-sourcing';
import { Instant } from '@market-miam/common';
import { OrderEvent, OrderPlaced, OrderRefused } from './events';
import { RefusalReason } from './refusal-reason';
import { TradingDay } from './trading-day';
import { HeldOrder } from './held-order';
import { OrderBookId } from './order-book-id';

export class OrderBook extends Aggregate {
  private readonly _holdsRecorded = new Set<string>();
  private _ordersPlaced = 0;

  constructor(private readonly _id: OrderBookId) {
    super();
  }

  place(held: HeldOrder, day: TradingDay, receivedAt: Instant) {
    if (this._holdsRecorded.has(held.orderId)) {
      return;
    }
    const availability = day.availabilityOf(held.lines);
    this.raise(availability === 'available'
      ? this.orderPlaced(held, receivedAt)
      : this.orderRefused(held, availability, receivedAt));
  }

  streamId(): string {
    return this._id.streamId();
  }

  apply(event: OrderEvent): void {
    switch (event.type) {
      case 'OrderPlaced':
        this._holdsRecorded.add(event.payload.orderId);
        this._ordersPlaced++;
        break;
      case 'OrderRefused':
        this._holdsRecorded.add(event.payload.orderId);
        break;
    }
  }

  private orderPlaced(held: HeldOrder, placedAt: Instant): OrderPlaced {
    return {
      type: 'OrderPlaced',
      payload: {
        ...this._id.value(),
        orderId: held.orderId,
        lines: held.lines,
        number: this._ordersPlaced + 1,
        paymentId: held.paymentId,
        placedAt: placedAt.value(),
      },
      version: 1,
    };
  }

  private orderRefused(held: HeldOrder, reason: RefusalReason, refusedAt: Instant): OrderRefused {
    return {
      type: 'OrderRefused',
      payload: {
        ...this._id.value(),
        orderId: held.orderId,
        lines: held.lines,
        paymentId: held.paymentId,
        reason,
        refusedAt: refusedAt.value(),
      },
      version: 1,
    };
  }
}
