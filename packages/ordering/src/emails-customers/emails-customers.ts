import { Email, Instant } from '@market-miam/common';
import { CheckpointedProcessor, Processor, SHREDDED, StoredEvent } from '@market-miam/event-sourcing';
import { CustomerEmails, OrderEnded, OrderEndedReason, OrderPaid, OrderReceived } from '../customer-emails';
import {
  CollectionCode,
  OrderBooks,
  OrderCancelled,
  OrderExpired,
  OrderId,
  OrderNotPlaced,
  OrderPlaced,
  OrderRefused,
  OrderRefusedByClosing,
  OrderReleased,
  OrderWithdrawn,
  PaymentTaken,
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

  async handle(event: StoredEvent<OrderPlaced | OrderNotPlaced | OrderEnding | PaymentTaken>): Promise<void> {
    switch (event.type) {
      case 'OrderPlaced':
        return this.orderReceived(event.payload);
      case 'OrderNotPlaced':
        return this.emailEnded(event.payload, 'not-placed', event.payload.customerEmail);
      case 'OrderRefused':
      case 'OrderRefusedByClosing':
      case 'OrderExpired':
      case 'OrderCancelled':
      case 'OrderWithdrawn':
      case 'OrderReleased':
        return this.orderEnded(event.payload, ENDINGS[event.type]);
      case 'PaymentTaken':
        return this.orderPaid(event.payload);
    }
  }

  eventTypes(): string[] {
    return ['OrderPlaced', 'OrderNotPlaced', ...Object.keys(ENDINGS), 'PaymentTaken'];
  }

  private async orderReceived(payload: OrderPlaced['payload']): Promise<void> {
    if (payload.customerEmail === SHREDDED) {
      return;
    }
    const day = VendorMarketDay.from(payload);
    const orderId = new OrderId(payload.orderId);
    const stall = await this.stalls.on(day);
    await this.emails.orderReceived(new OrderReceived(
      orderId,
      new Email(payload.customerEmail),
      stall,
      day,
      new Instant(payload.answerBy),
      this.addresses.orderPageAt(stall.subdomain(), day, orderId),
    ));
  }

  private async orderEnded(payload: OrderOfTheDay, reason: OrderEndedReason): Promise<void> {
    const book = await this.orderBooks.forDay(VendorMarketDay.from(payload));
    await this.emailEnded(payload, reason, book.customerEmailOf(new OrderId(payload.orderId)));
  }

  private async orderPaid(payload: PaymentTaken['payload']): Promise<void> {
    const day = VendorMarketDay.from(payload);
    const orderId = new OrderId(payload.orderId);
    const [stall, book] = await Promise.all([this.stalls.on(day), this.orderBooks.forDay(day)]);
    const to = book.customerEmailOf(orderId);
    if (to === SHREDDED || payload.code === SHREDDED) {
      return;
    }
    await this.emails.orderPaid(new OrderPaid(
      orderId,
      new Email(to),
      stall,
      day,
      new CollectionCode(payload.code),
      this.addresses.orderPageAt(stall.subdomain(), day, orderId),
    ));
  }

  private async emailEnded(payload: OrderOfTheDay, reason: OrderEndedReason, to?: string): Promise<void> {
    if (to === undefined || to === SHREDDED) {
      return;
    }
    const day = VendorMarketDay.from(payload);
    const orderId = new OrderId(payload.orderId);
    const stall = await this.stalls.on(day);
    await this.emails.orderEnded(new OrderEnded(
      orderId,
      new Email(to),
      stall,
      day,
      reason,
      this.addresses.orderPageAt(stall.subdomain(), day, orderId),
    ));
  }
}
