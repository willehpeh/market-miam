import { Command } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { RecordVendorAccountClosed } from '../record-vendor-account-closed';
import { VendorErased } from '../vendor/events';
import { VendorAccounts } from '../vendor-accounts';

@CheckpointedProcessor('closes-vendor-accounts')
export class ClosesVendorAccounts implements Processor {
  constructor(
    private readonly accounts: VendorAccounts,
    private readonly clock: Clock,
  ) {}

  async process(event: StoredEvent<VendorErased>): Promise<Command<unknown>[]> {
    await this.accounts.closeFor(event.payload);
    return [new RecordVendorAccountClosed(event.payload.vendorId, this.clock.now().value())];
  }

  eventTypes(): string[] {
    return ['VendorErased'];
  }
}
