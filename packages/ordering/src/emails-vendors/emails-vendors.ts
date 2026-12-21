import { Clock, Instant } from '@market-miam/common';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { VendorId, vendorIdFrom } from '@market-miam/shared-kernel';
import { Amount, OrderId, OrderPlaced, Receipt } from '../order';
import { OrderToAnswer, VendorEmails } from '../vendor-emails';

@CheckpointedProcessor('emails-vendors')
export class EmailsVendors implements Processor {
  constructor(
    private readonly emails: VendorEmails,
    private readonly clock: Clock,
  ) {}

  async handle(event: StoredEvent<OrderPlaced>): Promise<void> {
    const placed = event.payload;
    const answerBy = new Instant(placed.answerBy);
    if (answerBy.isBefore(this.clock.now())) {
      return;
    }
    await this.emails.orderToAnswer(
      new OrderToAnswer(
        new VendorId(vendorIdFrom(event)),
        new OrderId(placed.orderId),
        placed.number,
        new Amount(new Receipt(placed).total),
        answerBy,
      ),
    );
  }

  eventTypes(): string[] {
    return ['OrderPlaced'];
  }
}
