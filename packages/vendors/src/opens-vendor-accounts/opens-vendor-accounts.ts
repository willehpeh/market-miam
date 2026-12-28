import { Command } from '@nestjs/cqrs';
import { Clock } from '@market-miam/common';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { VendorId } from '@market-miam/shared-kernel';
import { EraseVendor } from '../erase-vendor';
import { RecordVendorAccountOpened } from '../record-vendor-account-opened';
import { Vendors } from '../vendor';
import { VendorInvited } from '../vendor/events';
import { VendorAccounts } from '../vendor-accounts';

@CheckpointedProcessor('opens-vendor-accounts')
export class OpensVendorAccounts implements Processor {
  constructor(
    private readonly vendors: Vendors,
    private readonly accounts: VendorAccounts,
    private readonly clock: Clock,
  ) {}

  async process(event: StoredEvent<VendorInvited>): Promise<Command<unknown>[]> {
    const { vendorId } = event.payload;
    const vendor = await this.vendors.forVendor(new VendorId(vendorId));
    if (vendor.isErased()) {
      return [];
    }
    const opening = await this.accounts.openFor(event.payload);
    const now = this.clock.now().value();
    // Any answer but open means this invitation can never become an account (ADR 0060).
    return [opening === 'open' ? new RecordVendorAccountOpened(vendorId, now) : new EraseVendor(vendorId, now)];
  }

  eventTypes(): string[] {
    return ['VendorInvited'];
  }
}
