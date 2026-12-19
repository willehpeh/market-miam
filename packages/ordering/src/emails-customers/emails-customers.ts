import { Email, Instant } from '@market-miam/common';
import { CheckpointedProcessor, Processor, SHREDDED, StoredEvent } from '@market-miam/event-sourcing';
import { CustomerEmails, OrderEmail, OrderEnded, OrderEndedReason, OrderHandedOverWithoutCode, OrderLeftUncollected, OrderPaid, OrderReceived, OrderRefunded, RefundEmail, RefundMade } from '../customer-emails';
import {
  Amount,
  CollectionCode,
  OrderBooks,
  OrderCancelled,
  OrderCollectedWithoutCode,
  OrderExpired,
  OrderId,
  OrderNotCollected,
  OrderNotPlaced,
  OrderPlaced,
  OrderRefused,
  OrderRefusedByClosing,
  OrderReleased,
  OrderWithdrawn,
  PaymentRefunded,
  PaymentTaken,
  RefundId,
  VendorMarketDay,
  VendorMarketDaySnapshot,
} from '../order';
import { StorefrontAddresses } from '../published-storefronts';
import { Stalls } from '../stalls';

type OrderEnding = OrderRefused | OrderRefusedByClosing | OrderExpired | OrderCancelled | OrderWithdrawn | OrderReleased;

type OrderOfTheDay = VendorMarketDaySnapshot & { orderId: string };

const ENDINGS: Record<OrderEnding['type'], OrderEndedReason> = {
  OrderRefused: 'refused',
  OrderRefusedByClosing: 'closed',
  OrderExpired: 'expired',
  OrderCancelled: 'cancelled',
  OrderWithdrawn: 'withdrawn',
  OrderReleased: 'released',
};

@CheckpointedProcessor('emails-customers')
export class EmailsCustomers implements Processor {
  constructor(
    private readonly emails: CustomerEmails,
    private readonly stalls: Stalls,
    private readonly addresses: StorefrontAddresses,
    private readonly orderBooks: OrderBooks,
  ) {}

  async handle(event: StoredEvent<OrderPlaced | OrderNotPlaced | OrderEnding | PaymentTaken | OrderCollectedWithoutCode | OrderNotCollected | PaymentRefunded>): Promise<void> {
    switch (event.type) {
      case 'OrderPlaced': {
        const placed = event.payload;
        return this.sendTo(placed, placed.customerEmail, (order) => this.emails.orderReceived(new OrderReceived(order, new Instant(placed.answerBy))));
      }
      case 'OrderNotPlaced':
        return this.sendTo(event.payload, event.payload.customerEmail, (order) => this.emails.orderEnded(new OrderEnded(order, 'not-placed')));
      case 'OrderRefused':
      case 'OrderRefusedByClosing':
      case 'OrderExpired':
      case 'OrderCancelled':
      case 'OrderWithdrawn':
      case 'OrderReleased': {
        const reason = ENDINGS[event.type];
        return this.sendToCustomerOf(event.payload, (order) => this.emails.orderEnded(new OrderEnded(order, reason)));
      }
      case 'PaymentTaken':
        return this.orderPaid(event.payload);
      case 'OrderCollectedWithoutCode':
        return this.sendToCustomerOf(event.payload, (order) => this.emails.orderHandedOverWithoutCode(new OrderHandedOverWithoutCode(order)));
      case 'OrderNotCollected':
        return this.sendToCustomerOf(event.payload, (order) => this.emails.orderLeftUncollected(new OrderLeftUncollected(order)));
      case 'PaymentRefunded':
        return this.paymentRefunded(event.payload);
    }
  }

  eventTypes(): string[] {
    return ['OrderPlaced', 'OrderNotPlaced', ...Object.keys(ENDINGS), 'PaymentTaken', 'OrderCollectedWithoutCode', 'OrderNotCollected', 'PaymentRefunded'];
  }

  private async orderPaid(payload: PaymentTaken['payload']): Promise<void> {
    if (payload.code === SHREDDED) {
      return;
    }
    const code = new CollectionCode(payload.code);
    await this.sendToCustomerOf(payload, (order) => this.emails.orderPaid(new OrderPaid(order, code)));
  }

  private async paymentRefunded(payload: PaymentRefunded['payload']): Promise<void> {
    const orderId = new OrderId(payload.orderId);
    const refundId = new RefundId(payload.refundId);
    const amount = new Amount(payload.amount);
    const book = await this.orderBooks.forDay(VendorMarketDay.from(payload));
    await this.sendTo(payload, book.customerEmailOf(orderId), (order) => {
      const refund = new RefundEmail(order, refundId, amount);
      return book.isEndingRefund(orderId, refundId) ? this.emails.orderRefunded(new OrderRefunded(refund)) : this.emails.refundMade(new RefundMade(refund));
    });
  }

  private async sendToCustomerOf(payload: OrderOfTheDay, send: (order: OrderEmail) => Promise<void>): Promise<void> {
    const book = await this.orderBooks.forDay(VendorMarketDay.from(payload));
    await this.sendTo(payload, book.customerEmailOf(new OrderId(payload.orderId)), send);
  }

  private async sendTo(payload: OrderOfTheDay, address: string | undefined, send: (order: OrderEmail) => Promise<void>): Promise<void> {
    if (address === undefined || address === SHREDDED) {
      return;
    }
    const day = VendorMarketDay.from(payload);
    const orderId = new OrderId(payload.orderId);
    const stall = await this.stalls.on(day);
    await send(new OrderEmail(orderId, new Email(address), stall, day, this.addresses.orderPageAt(stall.subdomain(), day, orderId)));
  }
}
