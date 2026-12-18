import { ListedOrder } from './listed-order';

export class OrdersInHand {
  constructor(private readonly orders: readonly ListedOrder[]) {}

  isClear(): boolean {
    return this.toAnswer().length === 0;
  }

  toAnswer(): number[] {
    return this.orders.filter((order) => order.awaitsAnswer()).map((order) => order.number());
  }
}
