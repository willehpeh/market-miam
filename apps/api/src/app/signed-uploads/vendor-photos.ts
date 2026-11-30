import { VendorId } from '@market-miam/shared-kernel';

export class VendorPhotos {
  constructor(private readonly vendorId: VendorId) {}

  coverPhoto(): string {
    return `vendors/${this.vendorId.value()}/storefront/cover-photo`;
  }

  dishPhoto(itemId: string): string {
    return `vendors/${this.vendorId.value()}/dishes/${itemId}`;
  }
}
