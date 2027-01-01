import { Command } from '@nestjs/cqrs';
import { Email, Instant } from '@market-miam/common';
import { CheckpointedProcessor, Processor, SHREDDED, StoredEvent } from '@market-miam/event-sourcing';
import { VendorId, vendorIdFrom } from '@market-miam/shared-kernel';
import { CustomerEmails, OrderEmail, OrderEnded, OrderEndedReason, OrderHandedOverWithoutCode, OrderLeftUncollected, OrderPaid, OrderReceived, OrderRefunded, RefundEmail, RefundMade } from '../customer-emails';
import {
  Amount,
  CollectionCode,
  OrderBooks,
  OrderCancelled,
  OrderCollected,
  OrderCollectedWithoutCode,
  OrderExpired,
  OrderId,
  OrderLeftUnpaid,
  OrderNotCollected,
  OrderNotPlaced,
  OrderPlaced,
  OrderRefusedByClosing,
  OrderRefusedForSoldOutDish,
  OrderReleased,
  OrderWithdrawn,
  PaymentRefunded,
  PaymentTaken,
  RefundId,
  VendorMarketDay,
  marketDayFrom,
} from '../order';
import { StorefrontAddresses } from '../published-storefronts';
import { Sellers } from '../sellers';
import { Stalls } from '../stalls';

type OrderEnding = OrderRefusedByClosing | OrderExpired | OrderCancelled | OrderWithdrawn | OrderReleased | OrderLeftUnpaid;

type Emailed = OrderPlaced | OrderNotPlaced | OrderEnding | OrderRefusedForSoldOutDish | PaymentTaken | OrderCollected | OrderCollectedWithoutCode | OrderNotCollected | PaymentRefunded;

const ENDINGS: Record<OrderEnding['type'], OrderEndedReason> = {
  OrderRefusedByClosing: 'closed',
  OrderExpired: 'expired',
  OrderCancelled: 'cancelled',
  OrderWithdrawn: 'withdrawn',
  OrderReleased: 'released',
  OrderLeftUnpaid: 'payment-refused',
};

@CheckpointedProcessor('emails-customers')
export class EmailsCustomers implements Processor {
  constructor(
    private readonly emails: CustomerEmails,
    private readonly stalls: Stalls,
    private readonly addresses: StorefrontAddresses,
    private readonly orderBooks: OrderBooks,
    private readonly sellers: Sellers,
  ) {}

  async process(event: StoredEvent<Emailed>): Promise<Command<unknown>[]> {
    await this.emailAbout(event);
    return [];
  }

  eventTypes(): string[] {
    return ['OrderPlaced', 'OrderNotPlaced', ...Object.keys(ENDINGS), 'OrderRefusedForSoldOutDish', 'PaymentTaken', 'OrderCollected', 'OrderCollectedWithoutCode', 'OrderNotCollected', 'PaymentRefunded'];
  }

  private async emailAbout(event: StoredEvent<Emailed>): Promise<void> {
    const day = marketDayFrom(event.payload, vendorIdFrom(event));
    const orderId = new OrderId(event.payload.orderId);
    switch (event.type) {
      case 'OrderPlaced': {
        const placed = event.payload;
        return this.sendTo(day, orderId, placed.customerEmail, (order) => this.emails.orderReceived(new OrderReceived(order, new Instant(placed.answerBy))));
      }
      case 'OrderNotPlaced':
        return this.sendTo(day, orderId, event.payload.customerEmail, (order) => this.emails.orderEnded(OrderEnded.as('not-placed', order)));
      case 'OrderRefusedByClosing':
      case 'OrderExpired':
      case 'OrderCancelled':
      case 'OrderWithdrawn':
      case 'OrderReleased':
      case 'OrderLeftUnpaid': {
        const reason = ENDINGS[event.type];
        return this.sendToCustomerOf(day, orderId, (order) => this.emails.orderEnded(OrderEnded.as(reason, order)));
      }
      case 'OrderRefusedForSoldOutDish': {
        const { name, variant } = event.payload.soldOut;
        return this.sendToCustomerOf(day, orderId, (order) => this.emails.orderEnded(OrderEnded.asSoldOut({ name, variant }, order)));
      }
      case 'PaymentTaken':
        return this.orderPaid(day, orderId, event.payload);
      case 'OrderCollected':
        return this.issueReceipt(day, orderId);
      case 'OrderCollectedWithoutCode':
        await this.sendToCustomerOf(day, orderId, (order) => this.emails.orderHandedOverWithoutCode(new OrderHandedOverWithoutCode(order)));
        return this.issueReceipt(day, orderId);
      case 'OrderNotCollected':
        await this.sendToCustomerOf(day, orderId, (order) => this.emails.orderLeftUncollected(new OrderLeftUncollected(order)));
        return this.issueReceipt(day, orderId);
      case 'PaymentRefunded':
        return this.paymentRefunded(day, orderId, event.payload);
    }
  }

  private async orderPaid(day: VendorMarketDay, orderId: OrderId, payload: PaymentTaken['payload']): Promise<void> {
    if (payload.code === SHREDDED) {
      return;
    }
    const code = new CollectionCode(payload.code);
    await this.sendToCustomerOf(day, orderId, (order) => this.emails.orderPaid(new OrderPaid(order, code)));
  }

  private async paymentRefunded(day: VendorMarketDay, orderId: OrderId, payload: PaymentRefunded['payload']): Promise<void> {
    const refundId = new RefundId(payload.refundId);
    const amount = new Amount(payload.amount);
    const book = await this.orderBooks.forDay(day);
    await this.sendTo(day, orderId, book.customerEmailOf(orderId), (order) => {
      const refund = new RefundEmail(order, refundId, amount);
      return book.isEndingRefund(orderId, refundId) ? this.emails.orderRefunded(new OrderRefunded(refund)) : this.emails.refundMade(new RefundMade(refund));
    });
  }

  private async issueReceipt(day: VendorMarketDay, orderId: OrderId): Promise<void> {
    const book = await this.orderBooks.forDay(day);
    const seller = await this.sellers.of(new VendorId(day.value().vendorId));
    await this.sendTo(day, orderId, book.customerEmailOf(orderId), (order) => seller.issue(book.receiptFor(orderId), order, this.emails));
  }

  private async sendToCustomerOf(day: VendorMarketDay, orderId: OrderId, send: (order: OrderEmail) => Promise<void>): Promise<void> {
    const book = await this.orderBooks.forDay(day);
    await this.sendTo(day, orderId, book.customerEmailOf(orderId), send);
  }

  private async sendTo(day: VendorMarketDay, orderId: OrderId, address: string | undefined, send: (order: OrderEmail) => Promise<void>): Promise<void> {
    if (address === undefined || address === SHREDDED) {
      return;
    }
    const stall = await this.stalls.on(day);
    const subdomain = stall.subdomain();
    await send(new OrderEmail(orderId, new Email(address), stall, day, this.addresses.orderPageAt(subdomain, day, orderId), this.addresses.privacyPolicyAt(subdomain)));
  }
}
