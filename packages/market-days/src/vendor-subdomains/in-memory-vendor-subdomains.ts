import { VendorId } from '@market-miam/shared-kernel';
import { VendorSubdomains } from './vendor-subdomains';

export class InMemoryVendorSubdomains implements VendorSubdomains {
  private readonly assigned = new Set<string>();

  assignTo(vendorId: string): void {
    this.assigned.add(vendorId);
  }

  async isAssignedTo(vendorId: VendorId): Promise<boolean> {
    return this.assigned.has(vendorId.value());
  }
}
