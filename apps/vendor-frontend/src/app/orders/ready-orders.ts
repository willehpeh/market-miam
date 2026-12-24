import { Injectable, signal } from '@angular/core';
import { ListedOrder } from './listed-order';

@Injectable({ providedIn: 'root' })
export class ReadyOrders {
  private readonly orderIds = signal<string[]>([]);

  include(order: ListedOrder): boolean {
    return this.orderIds().includes(order.orderId());
  }

  add(order: ListedOrder): void {
    this.orderIds.update((ready) => [...ready, order.orderId()]);
  }

  takeBack(order: ListedOrder): void {
    this.orderIds.update((ready) => ready.filter((orderId) => orderId !== order.orderId()));
  }
}
