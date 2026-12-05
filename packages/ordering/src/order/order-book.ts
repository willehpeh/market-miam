import { Aggregate } from '@market-miam/event-sourcing';
import { Instant } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import { OrderEvent, OrderPlaced, OrderRefused } from './events';
import { RefusalReason } from './refusal-reason';
import { TradingDay } from './trading-day';
import { HeldOrder } from './held-order';
import { OrderBookId } from './order-book-id';

export class OrderBook extends Aggregate {
  private readonly _holdsRecorded = new Set<string>();

  constructor(private readonly _id: OrderBookId) {
    super();
  }

  place(vendorId: VendorId, held: HeldOrder, day: TradingDay, receivedAt: Instant) {
    if (this._holdsRecorded.has(held.orderId)) {
      return;
    }
    const availability = day.availabilityOf(held.lines);
    this.raise(availability === 'available'
      ? this.orderPlaced(vendorId, held, receivedAt)
      : this.orderRefused(vendorId, held, availability, receivedAt));
  }

  streamId(): string {
    return this._id.streamId();
  }

  apply(event: OrderEvent): void {
    switch (event.type) {
      case 'OrderPlaced':
      case 'OrderRefused':
        this._holdsRecorded.add(event.payload.orderId);
        break;
    }
  }

  private orderPlaced(vendorId: VendorId, held: HeldOrder, placedAt: Instant): OrderPlaced {
    return {
      type: 'OrderPlaced',
      payload: {
        vendorId: vendorId.value(),
        orderId: held.orderId,
        marketId: held.marketId,
        date: held.date,
        lines: held.lines,
        number: this._holdsRecorded.size + 1,
        paymentId: held.paymentId,
        placedAt: placedAt.value(),
      },
      version: 1,
    };
  }

  private orderRefused(vendorId: VendorId, held: HeldOrder, reason: RefusalReason, refusedAt: Instant): OrderRefused {
    return {
      type: 'OrderRefused',
      payload: {
        vendorId: vendorId.value(),
        orderId: held.orderId,
        marketId: held.marketId,
        date: held.date,
        lines: held.lines,
        paymentId: held.paymentId,
        reason,
        refusedAt: refusedAt.value(),
      },
      version: 1,
    };
  }
}
