import { ListedOrder, ListedOrderView } from './listed-order';
import { Choice } from '../market-days/offering';

export class WaitingOrders {
  private readonly orders: ListedOrder[];

  constructor(listed: ListedOrderView[]) {
    this.orders = listed.map((view) => new ListedOrder(view)).filter((order) => order.isToAnswer());
  }

  askingFor(choice: Choice): number {
    return this.orders.filter((order) => order.asksFor(choice)).length;
  }

  askingForAnyOf(choices: Choice[]): number {
    return this.orders.filter((order) => choices.some((choice) => order.asksFor(choice))).length;
  }
}
