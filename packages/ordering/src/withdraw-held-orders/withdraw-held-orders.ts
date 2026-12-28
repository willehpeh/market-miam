import { Command } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';

export class WithdrawHeldOrders extends Command<void> {
  constructor(
    readonly vendorId: VendorId,
    readonly withdrawnAt: Instant,
  ) { super(); }
}
