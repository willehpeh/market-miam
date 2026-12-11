import { Aggregate } from '@market-miam/event-sourcing';
import { Instant } from '@market-miam/common';
import { OrderEvent, OrderPlaced, OrderRefused } from './events';
import { RefusalReason } from './refusal-reason';
import { TradingDay } from './trading-day';
import { HeldOrder } from './held-order';
import { VendorMarketDay } from './vendor-market-day';

export class OrderBook extends Aggregate {
  private readonly _holdsRecorded = new Set<string>();
  private _ordersPlaced = 0;

  constructor(private readonly _day: VendorMarketDay) {
    super();
  }

  place(held: HeldOrder, day: TradingDay, receivedAt: Instant) {
    if (this._holdsRecorded.has(held.orderId.value())) {
      return;
    }
    const availability = day.availabilityOf(held.lines.map((line) => line.basketLine()));
    this.raise(availability === 'available'
      ? this.orderPlaced(held, receivedAt)
      : this.orderRefused(held, availability, receivedAt));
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

  private orderPlaced(held: HeldOrder, placedAt: Instant): OrderPlaced {
    return {
      type: 'OrderPlaced',
      payload: {
        ...this._day.value(),
        orderId: held.orderId.value(),
        lines: held.lines.map((line) => line.snapshot()),
        number: this._ordersPlaced + 1,
        paymentId: held.paymentId.value(),
        accountId: held.accountId.value(),
        acceptedTermsOfSale: held.acceptedTermsOfSale.value(),
        customerName: held.customerName.value(),
        customerEmail: held.customerEmail.value(),
        placedAt: placedAt.value(),
      },
      version: 1,
    };
  }

  private orderRefused(held: HeldOrder, reason: RefusalReason, refusedAt: Instant): OrderRefused {
    return {
      type: 'OrderRefused',
      payload: {
        ...this._day.value(),
        orderId: held.orderId.value(),
        lines: held.lines.map((line) => line.snapshot()),
        paymentId: held.paymentId.value(),
        accountId: held.accountId.value(),
        reason,
        refusedAt: refusedAt.value(),
      },
      version: 1,
    };
  }
}
