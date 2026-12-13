import { VendorId } from '@market-miam/shared-kernel';
import { Subdomain } from './subdomain';

export abstract class PublishedStorefronts {
  abstract requirePublished(vendorId: VendorId): Promise<void>;
  abstract vendorPublishingAt(subdomain: Subdomain): Promise<VendorId>;
  abstract subdomainOf(vendorId: VendorId): Promise<Subdomain>;
}
