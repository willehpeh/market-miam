import { ListedOrderView, UnsentAnswer } from './listed-order';

interface StateChange {
  from: string;
  to: string;
}

export interface OrderAct {
  unsentAnswer?: UnsentAnswer;
  change?: StateChange;
  failedToSend?: true;
  dismissed?: true;
}

const STATE_ONCE_TAKEN: Record<UnsentAnswer, string> = { accept: 'accepted', refuse: 'refused' };

const STATE_ONCE_REFUSED: Record<string, string> = { 'already-accepted': 'accepted' };

export class VendorActs {
  constructor(private readonly byOrder: Record<string, OrderAct>) {}

  delayed(orderId: string, answer: UnsentAnswer): Record<string, OrderAct> {
    return this.changed(orderId, { unsentAnswer: answer, failedToSend: undefined });
  }

  takenBack(orderId: string): Record<string, OrderAct> {
    return this.changed(orderId, { unsentAnswer: undefined });
  }

  taken(orderId: string, answer: UnsentAnswer): Record<string, OrderAct> {
    return this.changed(orderId, { unsentAnswer: undefined, change: { from: 'awaiting-answer', to: STATE_ONCE_TAKEN[answer] } });
  }

  refused(orderId: string, refused: string): Record<string, OrderAct> {
    return this.changed(orderId, { unsentAnswer: undefined, change: { from: 'awaiting-answer', to: STATE_ONCE_REFUSED[refused] ?? refused } });
  }

  failedToSend(orderId: string): Record<string, OrderAct> {
    return this.changed(orderId, { unsentAnswer: undefined, change: undefined, failedToSend: true });
  }

  dismissed(orderId: string): Record<string, OrderAct> {
    return this.changed(orderId, { dismissed: true });
  }

  handedOver(orderId: string): Record<string, OrderAct> {
    return this.changed(orderId, { change: { from: 'paid', to: 'collected-without-code' }, failedToSend: undefined });
  }

  over(orders: ListedOrderView[]): ListedOrderView[] {
    return orders.filter((order) => !this.byOrder[order.orderId]?.dismissed).map((order) => this.shown(order, this.byOrder[order.orderId] ?? {}));
  }

  private shown(order: ListedOrderView, { unsentAnswer, change, failedToSend }: OrderAct): ListedOrderView {
    const listed = change && order.state === change.from ? { ...order, state: change.to } : order;
    if (unsentAnswer) {
      return { ...listed, unsentAnswer };
    }
    return failedToSend ? { ...listed, failedToSend } : listed;
  }

  private changed(orderId: string, change: OrderAct): Record<string, OrderAct> {
    return { ...this.byOrder, [orderId]: { ...this.byOrder[orderId], ...change } };
  }
}
