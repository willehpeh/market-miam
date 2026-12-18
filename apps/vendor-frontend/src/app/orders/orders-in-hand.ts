import { ListedOrder } from './listed-order';

export class OrdersInHand {
  constructor(private readonly orders: readonly ListedOrder[]) {}

  isClear(): boolean {
    return this.toAnswer().length === 0 && this.toHandOver().length === 0;
  }

  toAnswer(): number[] {
    return this.numbersOf(this.orders.filter((order) => order.awaitsAnswer()));
  }

  toHandOver(): number[] {
    return this.numbersOf(this.orders.filter((order) => order.awaitsHandOver()));
  }

  private numbersOf(orders: ListedOrder[]): number[] {
    return orders.map((order) => order.number()).sort((a, b) => a - b);
  }
}
