import { ImageReference } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import { ForeignPhotoError } from './foreign-photo.error';

export class VendorPhotos {
  constructor(private readonly vendorId: VendorId) {}

  coverPhoto(): string {
    return `vendors/${this.vendorId.value()}/storefront/cover-photo`;
  }

  dishPhoto(itemId: string): string {
    return `vendors/${this.vendorId.value()}/dishes/${itemId}`;
  }

  uploadOfDish(itemId: string, reference: string): ImageReference {
    const upload = new ImageReference(reference);
    if (!upload.isUploadOf(this.dishPhoto(itemId))) {
      throw new ForeignPhotoError();
    }
    return upload;
  }
}
