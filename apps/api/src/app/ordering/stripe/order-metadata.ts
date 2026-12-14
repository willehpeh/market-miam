import { OrderId, PaidOrder, VendorMarketDay } from '@market-miam/ordering';
import { StripeForm } from './stripe-form';

export class OrderMetadata {
  constructor(
    private readonly orderId: OrderId,
    private readonly marketDay: VendorMarketDay,
  ) {}

  static readFrom({ orderId, vendorId, marketId, date }: Record<string, string>, namingNoOrder: () => Error): OrderMetadata {
    if (orderId === undefined) {
      throw namingNoOrder();
    }
    return new OrderMetadata(new OrderId(orderId), VendorMarketDay.from({ vendorId, marketId, date }));
  }

  form(): StripeForm {
    return new StripeForm().with({ orderId: this.orderId.value(), ...this.marketDay.value() });
  }

  paidOrder(): PaidOrder {
    return { marketDay: this.marketDay, orderId: this.orderId };
  }
}
