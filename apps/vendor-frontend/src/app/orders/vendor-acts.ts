import { HeldAnswer, ListedOrderView } from './listed-order';

interface StateChange {
  from: string;
  to: string;
}

export interface OrderAct {
  held?: HeldAnswer;
  change?: StateChange;
  unsent?: true;
  dismissed?: true;
}

const STATE_ONCE_TAKEN: Record<HeldAnswer, string> = { accept: 'accepted', refuse: 'refused' };

const STATE_ONCE_REFUSED: Record<string, string> = { 'already-accepted': 'accepted' };

export class VendorActs {
  constructor(private readonly byOrder: Record<string, OrderAct>) {}

  held(orderId: string, answer: HeldAnswer): Record<string, OrderAct> {
    return this.changed(orderId, { held: answer, unsent: undefined });
  }

  takenBack(orderId: string): Record<string, OrderAct> {
    return this.changed(orderId, { held: undefined });
  }

  taken(orderId: string, answer: HeldAnswer): Record<string, OrderAct> {
    return this.changed(orderId, { held: undefined, change: { from: 'awaiting-answer', to: STATE_ONCE_TAKEN[answer] } });
  }

  refused(orderId: string, refused: string): Record<string, OrderAct> {
    return this.changed(orderId, { held: undefined, change: { from: 'awaiting-answer', to: STATE_ONCE_REFUSED[refused] ?? refused } });
  }

  unsent(orderId: string): Record<string, OrderAct> {
    return this.changed(orderId, { held: undefined, change: undefined, unsent: true });
  }

  dismissed(orderId: string): Record<string, OrderAct> {
    return this.changed(orderId, { dismissed: true });
  }

  handedOver(orderId: string): Record<string, OrderAct> {
    return this.changed(orderId, { change: { from: 'paid', to: 'collected-without-code' }, unsent: undefined });
  }

  over(orders: ListedOrderView[]): ListedOrderView[] {
    return orders.filter((order) => !this.byOrder[order.orderId]?.dismissed).map((order) => this.shown(order, this.byOrder[order.orderId] ?? {}));
  }

  private shown(order: ListedOrderView, { held, change, unsent }: OrderAct): ListedOrderView {
    const listed = change && order.state === change.from ? { ...order, state: change.to } : order;
    if (held) {
      return { ...listed, held };
    }
    return unsent ? { ...listed, unsent } : listed;
  }

  private changed(orderId: string, change: OrderAct): Record<string, OrderAct> {
    return { ...this.byOrder, [orderId]: { ...this.byOrder[orderId], ...change } };
  }
}
