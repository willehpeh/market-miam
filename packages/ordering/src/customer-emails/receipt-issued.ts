import { Receipt } from '../order';
import { IdentifiedSeller, SellerSnapshot } from '../sellers';
import { OrderEmail, OrderEmailSnapshot } from './order-email';

export type ReceiptIssuedSnapshot = OrderEmailSnapshot & { seller: SellerSnapshot; receipt: Receipt };

export class ReceiptIssued {
  constructor(
    private readonly _order: OrderEmail,
    private readonly _seller: IdentifiedSeller,
    private readonly _receipt: Receipt,
  ) {}

  value(): ReceiptIssuedSnapshot {
    return { ...this._order.value(), seller: this._seller.value(), receipt: this._receipt };
  }
}
