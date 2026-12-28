import { Clock, Instant } from '@market-miam/common';
import { CheckpointedProcessor, UnconvertedProcessor, StoredEvent } from '@market-miam/event-sourcing';
import { VendorId, vendorIdFrom } from '@market-miam/shared-kernel';
import { VendorAppAddresses } from '../continue-onboarding';
import { Amount, OrderId, OrderPlaced, Receipt, marketDayFrom } from '../order';
import { OrderToAnswer, VendorEmails } from '../vendor-emails';

@CheckpointedProcessor('emails-vendors')
export class EmailsVendors implements UnconvertedProcessor {
  constructor(
    private readonly emails: VendorEmails,
    private readonly clock: Clock,
    private readonly addresses: VendorAppAddresses,
  ) {}

  async handle(event: StoredEvent<OrderPlaced>): Promise<void> {
    const placed = event.payload;
    const vendorId = vendorIdFrom(event);
    const answerBy = new Instant(placed.answerBy);
    if (answerBy.isBefore(this.clock.now())) {
      return;
    }
    await this.emails.orderToAnswer(
      new OrderToAnswer(
        new VendorId(vendorId),
        new OrderId(placed.orderId),
        placed.number,
        new Amount(new Receipt(placed).total),
        answerBy,
        this.addresses.liveScreenOn(marketDayFrom(placed, vendorId)),
      ),
    );
  }

  eventTypes(): string[] {
    return ['OrderPlaced'];
  }
}
