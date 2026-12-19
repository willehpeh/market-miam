import { Email, Instant } from '@market-miam/common';
import { CheckpointedProcessor, Processor, SHREDDED, StoredEvent } from '@market-miam/event-sourcing';
import { CustomerEmails, OrderEnded, OrderEndedReason, OrderReceived } from '../customer-emails';
import {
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

  async handle(event: StoredEvent<OrderPlaced | OrderEnding | OrderNotPlaced>): Promise<void> {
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
      case 'OrderNotPlaced':
        return this.orderNotPlaced(event.payload);
    }
  }

  eventTypes(): string[] {
    return ['OrderPlaced', 'OrderRefused', 'OrderRefusedByClosing', 'OrderExpired', 'OrderCancelled', 'OrderWithdrawn', 'OrderReleased', 'OrderNotPlaced'];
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
    const book = await this.orderBooks.forDay(VendorMarketDay.from(payload));
    await this.emailEnded(payload, reason, new Email(book.customerEmailOf(new OrderId(payload.orderId))));
  }

  private async orderNotPlaced(payload: OrderNotPlaced['payload']): Promise<void> {
    if (payload.customerEmail === undefined) {
      return;
    }
    await this.emailEnded(payload, 'not-placed', new Email(payload.customerEmail));
  }

  private async emailEnded(payload: VendorMarketDaySnapshot & { orderId: string }, reason: OrderEndedReason, to: Email): Promise<void> {
    const day = VendorMarketDay.from(payload);
    const orderId = new OrderId(payload.orderId);
    const stall = await this.stalls.on(day);
    await this.emails.orderEnded(new OrderEnded(
      orderId,
      to,
      stall,
      day,
      reason,
      this.addresses.orderPageAt(stall.subdomain(), day, orderId),
    ));
  }
}
