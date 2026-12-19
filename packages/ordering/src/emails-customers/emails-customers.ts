import { Email, Instant } from '@market-miam/common';
import { CheckpointedProcessor, Processor, SHREDDED, StoredEvent } from '@market-miam/event-sourcing';
import { CustomerEmails, OrderReceived } from '../customer-emails';
import { OrderId, OrderPlaced, VendorMarketDay } from '../order';
import { StorefrontAddresses } from '../published-storefronts';
import { Stalls } from '../stalls';

@CheckpointedProcessor('emails-customers')
export class EmailsCustomers implements Processor {
  constructor(
    private readonly emails: CustomerEmails,
    private readonly stalls: Stalls,
    private readonly addresses: StorefrontAddresses,
  ) {}

  async handle({ payload }: StoredEvent<OrderPlaced>): Promise<void> {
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

  eventTypes(): string[] {
    return ['OrderPlaced'];
  }
}
