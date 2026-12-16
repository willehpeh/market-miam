import { HeldAnswer, ListedOrder, ListedOrderView } from './listed-order';

export class VendorAnswers {
  constructor(
    private readonly held: Record<string, HeldAnswer>,
    private readonly taken: Record<string, string>,
    private readonly dismissed: string[],
    private readonly unsent: string[],
  ) {}

  over(orders: ListedOrderView[]): ListedOrderView[] {
    return orders.filter((order) => !this.dismissed.includes(order.orderId)).map((order) => this.overOne(order));
  }

  private overOne(order: ListedOrderView): ListedOrderView {
    const held = this.held[order.orderId];
    const shown = new ListedOrder(order).awaitsAnswer() ? { ...order, state: this.taken[order.orderId] ?? order.state } : order;
    if (held) {
      return { ...shown, held };
    }
    return this.unsent.includes(order.orderId) ? { ...shown, unsent: true } : shown;
  }
}
