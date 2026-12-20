import { VendorId } from '@market-miam/shared-kernel';

export abstract class VendorSubdomains {
  abstract isAssignedTo(vendorId: VendorId): Promise<boolean>;
}
