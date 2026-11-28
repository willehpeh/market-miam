import { VendorId } from '@market-miam/shared-kernel';

export abstract class PublishedStorefronts {
  abstract requirePublished(vendorId: VendorId): Promise<void>;
  abstract vendorPublishingAt(subdomain: string): Promise<VendorId>;
}
