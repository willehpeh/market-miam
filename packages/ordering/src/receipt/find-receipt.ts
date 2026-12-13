import { Query } from '@nestjs/cqrs';
import { Receipt } from '../order';

export class FindReceipt extends Query<Receipt> {
  constructor(
    public readonly vendorId: string,
    public readonly marketId: string,
    public readonly date: string,
    public readonly orderId: string,
  ) {
    super();
  }
}
