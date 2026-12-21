import { Seller } from './seller';

export class ErasedSeller implements Seller {
  async issue(): Promise<void> {
    return;
  }
}
