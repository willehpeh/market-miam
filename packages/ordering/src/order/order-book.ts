import { Aggregate } from '@market-miam/event-sourcing';
import { Instant } from '@market-miam/common';
import { OrderEvent, OrderPlaced, OrderRefused } from './events';
import { RefusalReason } from './refusal-reason';
import { TradingDay } from './trading-day';
import { RequestedOrder } from './requested-order';
import { VendorMarketDay } from './vendor-market-day';

export class OrderBook extends Aggregate {
  private readonly _holdsRecorded = new Set<string>();
  private _ordersPlaced = 0;

  constructor(private readonly _day: VendorMarketDay) {
    super();
  }

  place(requested: RequestedOrder, day: TradingDay, receivedAt: Instant) {
    if (this._holdsRecorded.has(requested.orderId.value())) {
      return;
    }
    const availability = day.availabilityOf(requested.lines.map((line) => line.basketLine()));
    this.raise(availability === 'available'
      ? this.orderPlaced(requested, receivedAt)
      : this.orderRefused(requested, availability, receivedAt));
  }

  streamId(): string {
    return `ordering-order-book/${this._day.id()}`;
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

  private orderPlaced(requested: RequestedOrder, placedAt: Instant): OrderPlaced {
    return {
      type: 'OrderPlaced',
      payload: {
        ...this._day.value(),
        orderId: requested.orderId.value(),
        lines: requested.lines.map((line) => line.snapshot()),
        number: this._ordersPlaced + 1,
        paymentId: requested.paymentId.value(),
        accountId: requested.accountId.value(),
        acceptedTermsOfSale: requested.acceptedTermsOfSale.value(),
        customerName: requested.customerName.value(),
        customerEmail: requested.customerEmail.value(),
        placedAt: placedAt.value(),
      },
      version: 1,
    };
  }

  private orderRefused(requested: RequestedOrder, reason: RefusalReason, refusedAt: Instant): OrderRefused {
    return {
      type: 'OrderRefused',
      payload: {
        ...this._day.value(),
        orderId: requested.orderId.value(),
        lines: requested.lines.map((line) => line.snapshot()),
        paymentId: requested.paymentId.value(),
        accountId: requested.accountId.value(),
        reason,
        refusedAt: refusedAt.value(),
      },
      version: 1,
    };
  }
}
