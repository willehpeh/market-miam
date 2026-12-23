import { ListedOrder, ListedOrderLineView } from './listed-order';

export class DishTally {
  private constructor(private readonly quantities: Map<string, number>) {}

  static of(orders: ListedOrder[]): DishTally {
    const quantities = new Map<string, number>();
    orders.flatMap((order) => order.lines()).forEach((line) => quantities.set(line.name, (quantities.get(line.name) ?? 0) + line.quantity));
    return new DishTally(quantities);
  }

  isEmpty(): boolean {
    return this.quantities.size === 0;
  }

  mostAskedFirst(): ListedOrderLineView[] {
    return [...this.quantities]
      .map(([name, quantity]) => ({ name, quantity }))
      .sort((dish, other) => other.quantity - dish.quantity || dish.name.localeCompare(other.name));
  }
}
