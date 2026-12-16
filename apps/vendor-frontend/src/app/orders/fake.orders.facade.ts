import { computed, Injectable, Signal, signal } from '@angular/core';
import { OrdersFacade } from './orders.facade';
import { HeldAnswer, ListedOrder, ListedOrderView } from './listed-order';

@Injectable()
export class FakeOrdersFacade implements OrdersFacade {
  private readonly listedAt = signal<Record<string, ListedOrderView[]>>({});
  private readonly failedAt = signal<Record<string, boolean>>({});
  private unreachable = false;
  private readonly servedAt = new Map<string, ListedOrderView[]>();
  private readonly heldAnswersAt = signal<Record<string, Record<string, HeldAnswer>>>({});

  today(marketId: string): Signal<ListedOrderView[]> {
    return computed(() =>
      (this.listedAt()[marketId] ?? []).map((order) => {
        const held = this.heldAnswersAt()[marketId]?.[order.orderId];
        return held ? { ...order, held } : order;
      }),
    );
  }

  newOrderCount(marketId: string): Signal<number> {
    return computed(() => (this.listedAt()[marketId] ?? []).filter((order) => new ListedOrder(order).awaitsAnswer()).length);
  }

  failed(marketId: string): Signal<boolean> {
    return computed(() => this.failedAt()[marketId] ?? false);
  }

  goUnreachable(): void {
    this.unreachable = true;
  }

  goReachable(): void {
    this.unreachable = false;
  }

  holding(marketId: string, orders: ListedOrderView[]): void {
    this.servedAt.set(marketId, orders);
  }

  accept(marketId: string, orderId: string): void {
    this.hold(marketId, orderId, 'accept');
  }

  refuse(marketId: string, orderId: string): void {
    this.hold(marketId, orderId, 'refuse');
  }

  sendHeldAnswers(): void {
    return;
  }

  takeBack(marketId: string, orderId: string): void {
    this.heldAnswersAt.update((heldAnswersAt) => {
      const { [orderId]: _takenBack, ...held } = heldAnswersAt[marketId] ?? {};
      return { ...heldAnswersAt, [marketId]: held };
    });
  }

  private hold(marketId: string, orderId: string, answer: HeldAnswer): void {
    this.heldAnswersAt.update((heldAnswersAt) => ({ ...heldAnswersAt, [marketId]: { ...heldAnswersAt[marketId], [orderId]: answer } }));
  }

  load(marketId: string): void {
    this.failedAt.update((failedAt) => ({ ...failedAt, [marketId]: this.unreachable }));
    if (!this.unreachable) {
      this.listedAt.update((listedAt) => ({ ...listedAt, [marketId]: this.servedAt.get(marketId) ?? [] }));
    }
  }
}
