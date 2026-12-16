import { HeldAnswer, ListedOrder, ListedOrderView } from './listed-order';

export class VendorAnswers {
  constructor(
    private readonly held: Record<string, HeldAnswer>,
    private readonly taken: Record<string, string>,
  ) {}

  over(orders: ListedOrderView[]): ListedOrderView[] {
    return orders.map((order) => this.overOne(order));
  }

  private overOne(order: ListedOrderView): ListedOrderView {
    const held = this.held[order.orderId];
    const shown = new ListedOrder(order).awaitsAnswer() ? { ...order, state: this.taken[order.orderId] ?? order.state } : order;
    return held ? { ...shown, held } : shown;
  }
}
