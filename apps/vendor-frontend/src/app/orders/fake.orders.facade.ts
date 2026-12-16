import { computed, Injectable, Signal, signal } from '@angular/core';
import { OrdersFacade } from './orders.facade';
import { VendorAnswers } from './vendor-answers';
import { HeldAnswer, ListedOrder, ListedOrderView, STATE_ONCE_TAKEN, stateAsRefused } from './listed-order';

@Injectable()
export class FakeOrdersFacade implements OrdersFacade {
  private readonly listedAt = signal<Record<string, ListedOrderView[]>>({});
  private readonly failedAt = signal<Record<string, boolean>>({});
  private unreachable = false;
  private refusedAs?: string;
  private readonly servedAt = new Map<string, ListedOrderView[]>();
  private readonly heldAnswers = signal<Record<string, HeldAnswer>>({});
  private readonly takenStates = signal<Record<string, string>>({});
  private readonly dismissed = signal<string[]>([]);
  private readonly unsent = signal<string[]>([]);

  today(marketId: string): Signal<ListedOrderView[]> {
    return computed(() => new VendorAnswers(this.heldAnswers(), this.takenStates(), this.dismissed(), this.unsent()).over(this.listedAt()[marketId] ?? []));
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

  accept(_marketId: string, orderId: string): void {
    this.hold(orderId, 'accept');
  }

  refuse(_marketId: string, orderId: string): void {
    this.hold(orderId, 'refuse');
  }

  refusingAnswers(refused: string): void {
    this.refusedAs = refused;
  }

  sendHeldAnswers(): void {
    if (this.unreachable) {
      this.unsent.update((unsent) => [...unsent, ...Object.keys(this.heldAnswers())]);
      this.heldAnswers.set({});
      return;
    }
    const taken = Object.entries(this.heldAnswers()).map(([orderId, answer]) => [orderId, this.refusedAs ? stateAsRefused(this.refusedAs) : STATE_ONCE_TAKEN[answer]]);
    this.takenStates.update((takenStates) => ({ ...takenStates, ...Object.fromEntries(taken) }));
    this.heldAnswers.set({});
  }

  takeBack(_marketId: string, orderId: string): void {
    this.heldAnswers.update(({ [orderId]: _takenBack, ...heldAnswers }) => heldAnswers);
  }

  dismiss(orderId: string): void {
    this.dismissed.update((dismissed) => [...dismissed, orderId]);
  }

  private hold(orderId: string, answer: HeldAnswer): void {
    this.heldAnswers.update((heldAnswers) => ({ ...heldAnswers, [orderId]: answer }));
    this.unsent.update((unsent) => unsent.filter((unsentId) => unsentId !== orderId));
  }

  load(marketId: string): void {
    this.failedAt.update((failedAt) => ({ ...failedAt, [marketId]: this.unreachable }));
    if (!this.unreachable) {
      this.listedAt.update((listedAt) => ({ ...listedAt, [marketId]: this.servedAt.get(marketId) ?? [] }));
    }
  }
}
