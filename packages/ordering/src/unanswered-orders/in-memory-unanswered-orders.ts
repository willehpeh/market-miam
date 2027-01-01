import { OrderId } from '../order';
import { Instant } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import { UnansweredOrder } from './unanswered-order';
import { UnansweredOrders } from './unanswered-orders';
import { UnansweredOrdersStore } from './unanswered-orders.store';

export class InMemoryUnansweredOrders implements UnansweredOrders, UnansweredOrdersStore {
  private orders: UnansweredOrder[] = [];

  async add(order: UnansweredOrder): Promise<void> {
    this.orders.push(order);
  }

  async remove(orderId: OrderId): Promise<void> {
    this.orders = this.orders.filter((order) => order.orderId !== orderId.value());
  }

  async pastAnswerBy(now: Instant): Promise<UnansweredOrder[]> {
    return this.orders.filter((order) => new Instant(order.answerBy).isBefore(now));
  }

  async awaitingAnswerFrom(vendorId: VendorId): Promise<UnansweredOrder[]> {
    return this.orders.filter((order) => order.vendorId === vendorId.value());
  }

  async clear(): Promise<void> {
    this.orders = [];
  }
}
