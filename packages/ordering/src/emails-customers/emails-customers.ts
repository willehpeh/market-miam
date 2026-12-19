import { Email, Instant } from '@market-miam/common';
import { CheckpointedProcessor, Processor, SHREDDED, StoredEvent } from '@market-miam/event-sourcing';
import { CustomerEmails, OrderEnded, OrderReceived } from '../customer-emails';
import { OrderBooks, OrderId, OrderPlaced, OrderRefused, VendorMarketDay } from '../order';
import { StorefrontAddresses } from '../published-storefronts';
import { Stalls } from '../stalls';

@CheckpointedProcessor('emails-customers')
export class EmailsCustomers implements Processor {
  constructor(
    private readonly emails: CustomerEmails,
    private readonly stalls: Stalls,
    private readonly addresses: StorefrontAddresses,
    private readonly orderBooks: OrderBooks,
  ) {}

  async handle(event: StoredEvent<OrderPlaced | OrderRefused>): Promise<void> {
    switch (event.type) {
      case 'OrderPlaced':
        return this.orderReceived(event.payload);
      case 'OrderRefused':
        return this.orderEnded(event.payload);
    }
  }

  eventTypes(): string[] {
    return ['OrderPlaced', 'OrderRefused'];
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

  private async orderEnded(payload: OrderRefused['payload']): Promise<void> {
    const day = VendorMarketDay.from(payload);
    const orderId = new OrderId(payload.orderId);
    const [stall, book] = await Promise.all([this.stalls.on(day), this.orderBooks.forDay(day)]);
    await this.emails.orderEnded(new OrderEnded(
      orderId,
      new Email(book.customerEmailOf(orderId)),
      stall,
      day,
      'refused',
      this.addresses.orderPageAt(stall.subdomain(), day, orderId),
    ));
  }
}
