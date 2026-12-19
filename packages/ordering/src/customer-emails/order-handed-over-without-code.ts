import { OrderEmail, OrderEmailSnapshot } from './order-email';

export class OrderHandedOverWithoutCode {
  constructor(private readonly _order: OrderEmail) {}

  value(): OrderEmailSnapshot {
    return this._order.value();
  }
}
