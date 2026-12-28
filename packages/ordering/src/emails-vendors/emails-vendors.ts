import { Command } from '@nestjs/cqrs';
import { Clock, Instant } from '@market-miam/common';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { VendorId, vendorIdFrom } from '@market-miam/shared-kernel';
import { VendorAppAddresses } from '../continue-onboarding';
import { Amount, OrderId, OrderPlaced, Receipt, marketDayFrom } from '../order';
import { OrderToAnswer, VendorEmails } from '../vendor-emails';

@CheckpointedProcessor('emails-vendors')
export class EmailsVendors implements Processor {
  constructor(
    private readonly emails: VendorEmails,
    private readonly clock: Clock,
    private readonly addresses: VendorAppAddresses,
  ) {}

  async process(event: StoredEvent<OrderPlaced>): Promise<Command<unknown>[]> {
    const placed = event.payload;
    const vendorId = vendorIdFrom(event);
    const answerBy = new Instant(placed.answerBy);
    if (!answerBy.isBefore(this.clock.now())) {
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
    return [];
  }

  eventTypes(): string[] {
    return ['OrderPlaced'];
  }
}
