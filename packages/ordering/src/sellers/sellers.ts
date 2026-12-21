import { VendorId } from '@market-miam/shared-kernel';
import { Seller } from './seller';

export abstract class Sellers {
  abstract of(vendorId: VendorId): Promise<Seller>;
}
