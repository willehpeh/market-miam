import { VendorId } from '@market-miam/shared-kernel';
import { ErasedSeller } from './erased-seller';
import { IdentifiedSeller, SellerSnapshot } from './identified-seller';
import { Seller } from './seller';
import { Sellers } from './sellers';

export class InMemorySellers implements Sellers {
  private readonly identified = new Map<string, IdentifiedSeller>();

  identify({ vendorId, ...identity }: SellerSnapshot & { vendorId: string }): void {
    this.identified.set(vendorId, new IdentifiedSeller(identity));
  }

  async of(vendorId: VendorId): Promise<Seller> {
    return this.identified.get(vendorId.value()) ?? new ErasedSeller();
  }
}
