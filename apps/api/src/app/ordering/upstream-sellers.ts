import { Injectable } from '@nestjs/common';
import { ErasedSeller, Seller, Sellers } from '@market-miam/ordering';

@Injectable()
export class UpstreamSellers implements Sellers {
  async of(): Promise<Seller> {
    return new ErasedSeller();
  }
}
