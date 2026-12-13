import { Aggregate } from '@market-miam/event-sourcing';
import { Instant } from '@market-miam/common';
import { OrderAccepted, OrderEvent, OrderPlaced, OrderNotPlaced } from './events';
import { RefusalReason } from './refusal-reason';
import { TradingDay } from './trading-day';
import { HeldOrder } from './held-order';
import { OrderId } from './order-id';
import { LateAnswerError } from './late-answer.error';
import { UnknownOrderError } from './unknown-order.error';
import { VendorMarketDay } from './vendor-market-day';

export class OrderBook extends Aggregate {
  private readonly _holdsRecorded = new Set<string>();
  private _ordersPlaced = 0;
  private readonly _answerDeadlines = new Map<string, Instant>();
  private readonly _ordersAccepted = new Set<string>();
  private readonly _payments = new Map<string, { paymentId: string; accountId: string }>();

  constructor(private readonly _day: VendorMarketDay) {
    super();
  }

  place(held: HeldOrder, day: TradingDay, receivedAt: Instant) {
    if (this._holdsRecorded.has(held.orderId.value())) {
      return;
    }
    const availability = day.availabilityOf(held.lines.map((line) => line.basketLine()));
    this.raise(availability === 'available'
      ? this.orderPlaced(held, receivedAt, day.answerBy(receivedAt))
      : this.orderNotPlaced(held, availability, receivedAt));
  }

  accept(orderId: OrderId, acceptedAt: Instant) {
    if (this._ordersAccepted.has(orderId.value())) {
      return;
    }
    const answerBy = this._answerDeadlines.get(orderId.value());
    if (!answerBy) {
      throw new UnknownOrderError();
    }
    if (answerBy.isBefore(acceptedAt)) {
      throw new LateAnswerError();
    }
    this.raise(this.orderAccepted(orderId, acceptedAt));
  }

  streamId(): string {
    return `ordering-order-book/${this._day.id()}`;
  }

  apply(event: OrderEvent): void {
    switch (event.type) {
      case 'OrderPlaced':
        this._holdsRecorded.add(event.payload.orderId);
        this._ordersPlaced++;
        this._answerDeadlines.set(event.payload.orderId, new Instant(event.payload.answerBy));
        this._payments.set(event.payload.orderId, { paymentId: event.payload.paymentId, accountId: event.payload.accountId });
        break;
      case 'OrderNotPlaced':
        this._holdsRecorded.add(event.payload.orderId);
        break;
      case 'OrderAccepted':
        this._ordersAccepted.add(event.payload.orderId);
        break;
    }
  }

  private orderPlaced(held: HeldOrder, placedAt: Instant, answerBy: Instant): OrderPlaced {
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
        answerBy: answerBy.value(),
      },
      version: 1,
    };
  }

  private orderAccepted(orderId: OrderId, acceptedAt: Instant): OrderAccepted {
    return {
      type: 'OrderAccepted',
      payload: {
        ...this._day.value(),
        orderId: orderId.value(),
        paymentId: this._payments.get(orderId.value())?.paymentId ?? '',
        accountId: this._payments.get(orderId.value())?.accountId ?? '',
        acceptedAt: acceptedAt.value(),
      },
      version: 1,
    };
  }

  private orderNotPlaced(held: HeldOrder, reason: RefusalReason, refusedAt: Instant): OrderNotPlaced {
    return {
      type: 'OrderNotPlaced',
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
