import { HeldAnswer, ListedOrder, ListedOrderView } from './listed-order';

export interface OrderAnswer {
  held?: HeldAnswer;
  state?: string;
  unsent?: true;
  dismissed?: true;
  handedOver?: true;
}

const STATE_ONCE_TAKEN: Record<HeldAnswer, string> = { accept: 'accepted', refuse: 'refused' };

const STATE_ONCE_REFUSED: Record<string, string> = { 'already-accepted': 'accepted' };

export class VendorAnswers {
  constructor(private readonly byOrder: Record<string, OrderAnswer>) {}

  held(orderId: string, answer: HeldAnswer): Record<string, OrderAnswer> {
    return this.changed(orderId, { held: answer, unsent: undefined });
  }

  takenBack(orderId: string): Record<string, OrderAnswer> {
    return this.changed(orderId, { held: undefined });
  }

  taken(orderId: string, answer: HeldAnswer): Record<string, OrderAnswer> {
    return this.changed(orderId, { held: undefined, state: STATE_ONCE_TAKEN[answer] });
  }

  refused(orderId: string, refused: string): Record<string, OrderAnswer> {
    return this.changed(orderId, { held: undefined, state: STATE_ONCE_REFUSED[refused] ?? refused });
  }

  unsent(orderId: string): Record<string, OrderAnswer> {
    return this.changed(orderId, { held: undefined, handedOver: undefined, unsent: true });
  }

  dismissed(orderId: string): Record<string, OrderAnswer> {
    return this.changed(orderId, { dismissed: true });
  }

  handedOver(orderId: string): Record<string, OrderAnswer> {
    return this.changed(orderId, { handedOver: true, unsent: undefined });
  }

  over(orders: ListedOrderView[]): ListedOrderView[] {
    return orders.filter((order) => !this.byOrder[order.orderId]?.dismissed).map((order) => this.shown(order, this.byOrder[order.orderId] ?? {}));
  }

  private shown(order: ListedOrderView, { held, state, unsent, handedOver }: OrderAnswer): ListedOrderView {
    if (handedOver && new ListedOrder(order).isPaid()) {
      return { ...order, state: 'collected-without-code' };
    }
    const listed = state && new ListedOrder(order).awaitsAnswer() ? { ...order, state } : order;
    if (held) {
      return { ...listed, held };
    }
    return unsent ? { ...listed, unsent } : listed;
  }

  private changed(orderId: string, change: OrderAnswer): Record<string, OrderAnswer> {
    return { ...this.byOrder, [orderId]: { ...this.byOrder[orderId], ...change } };
  }
}
