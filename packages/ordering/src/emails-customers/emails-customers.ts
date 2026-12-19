import { Email, Instant } from '@market-miam/common';
import { CheckpointedProcessor, Processor, SHREDDED, StoredEvent } from '@market-miam/event-sourcing';
import { CustomerEmails, OrderEnded, OrderEndedReason, OrderReceived } from '../customer-emails';
import {
  OrderBooks,
  OrderCancelled,
  OrderExpired,
  OrderId,
  OrderPlaced,
  OrderRefused,
  OrderRefusedByClosing,
  OrderReleased,
  OrderWithdrawn,
  VendorMarketDay,
  VendorMarketDaySnapshot,
} from '../order';
import { StorefrontAddresses } from '../published-storefronts';
import { Stalls } from '../stalls';

type OrderEnding = OrderRefused | OrderRefusedByClosing | OrderExpired | OrderCancelled | OrderWithdrawn | OrderReleased;

@CheckpointedProcessor('emails-customers')
export class EmailsCustomers implements Processor {
  constructor(
    private readonly emails: CustomerEmails,
    private readonly stalls: Stalls,
    private readonly addresses: StorefrontAddresses,
    private readonly orderBooks: OrderBooks,
  ) {}

  async handle(event: StoredEvent<OrderPlaced | OrderEnding>): Promise<void> {
    switch (event.type) {
      case 'OrderPlaced':
        return this.orderReceived(event.payload);
      case 'OrderRefused':
        return this.orderEnded(event.payload, 'refused');
      case 'OrderRefusedByClosing':
        return this.orderEnded(event.payload, 'closed');
      case 'OrderExpired':
        return this.orderEnded(event.payload, 'expired');
      case 'OrderCancelled':
        return this.orderEnded(event.payload, 'cancelled');
      case 'OrderWithdrawn':
        return this.orderEnded(event.payload, 'withdrawn');
      case 'OrderReleased':
        return this.orderEnded(event.payload, 'released');
    }
  }

  eventTypes(): string[] {
    return ['OrderPlaced', 'OrderRefused', 'OrderRefusedByClosing', 'OrderExpired', 'OrderCancelled', 'OrderWithdrawn', 'OrderReleased'];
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

  private async orderEnded(payload: VendorMarketDaySnapshot & { orderId: string }, reason: OrderEndedReason): Promise<void> {
    const day = VendorMarketDay.from(payload);
    const orderId = new OrderId(payload.orderId);
    const [stall, book] = await Promise.all([this.stalls.on(day), this.orderBooks.forDay(day)]);
    await this.emails.orderEnded(new OrderEnded(
      orderId,
      new Email(book.customerEmailOf(orderId)),
      stall,
      day,
      reason,
      this.addresses.orderPageAt(stall.subdomain(), day, orderId),
    ));
  }
}
