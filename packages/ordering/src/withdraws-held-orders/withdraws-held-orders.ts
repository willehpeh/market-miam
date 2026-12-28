import { Command } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { VendorId, vendorIdFrom } from '@market-miam/shared-kernel';
import { PaymentAccountDisabled } from '../merchant/events';
import { WithdrawHeldOrders } from '../withdraw-held-orders';

@CheckpointedProcessor('withdraws-held-orders')
export class WithdrawsHeldOrders implements Processor {
  process(event: StoredEvent<PaymentAccountDisabled>): Promise<Command<unknown>[]> {
    return Promise.resolve([new WithdrawHeldOrders(new VendorId(vendorIdFrom(event)), new Instant(event.payload.disabledAt))]);
  }

  eventTypes(): string[] {
    return ['PaymentAccountDisabled'];
  }
}
