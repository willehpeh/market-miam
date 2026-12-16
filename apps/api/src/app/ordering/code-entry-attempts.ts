import { Clock } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import { AttemptWindows } from './attempt-windows';

export class CodeEntryAttempts {
  private readonly windows = new AttemptWindows(20, 1);

  constructor(private readonly clock: Clock) {}

  count(vendor: VendorId): void {
    this.windows.count(vendor.value(), this.clock.now());
  }
}
