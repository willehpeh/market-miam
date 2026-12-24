import { ListedOrder } from './listed-order';
import { ReadyOrders } from './ready-orders';

export class Preparation {
  private constructor(
    private readonly unready: ListedOrder[],
    private readonly ready: ListedOrder[],
  ) {}

  static of(orders: ListedOrder[], readyOrders: ReadyOrders): Preparation {
    const accepted = orders
      .filter((order) => order.isToPrepare() || order.fellThroughOnceAccepted())
      .sort((order, other) => order.oldestAcceptedFirst(other));
    const ready = accepted.filter((order) => order.awaitsHandOver() && readyOrders.include(order));
    return new Preparation(accepted.filter((order) => !ready.includes(order)), ready);
  }

  tickets(): ListedOrder[] {
    return this.unready;
  }

  toPrepare(): ListedOrder[] {
    return this.unready.filter((order) => order.isToPrepare());
  }

  readyOrders(): ListedOrder[] {
    return this.ready;
  }

  isEmpty(): boolean {
    return !this.unready.length && !this.ready.length;
  }
}
