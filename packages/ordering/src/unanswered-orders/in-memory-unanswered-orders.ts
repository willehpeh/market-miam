import { Instant } from '@market-miam/common';

type UnansweredOrder = { vendorId: string; marketId: string; date: string; orderId: string; answerBy: string };

export class InMemoryUnansweredOrders {
  private orders: UnansweredOrder[] = [];

  async add(order: UnansweredOrder): Promise<void> {
    this.orders.push(order);
  }

  async remove(orderId: string): Promise<void> {
    this.orders = this.orders.filter((order) => order.orderId !== orderId);
  }

  async pastAnswerBy(now: Instant): Promise<UnansweredOrder[]> {
    return this.orders.filter((order) => new Instant(order.answerBy).isBefore(now));
  }

  async clear(): Promise<void> {
    this.orders = [];
  }
}
