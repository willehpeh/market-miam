import { computed, Injectable, Signal, signal } from '@angular/core';
import { OrdersFacade } from './orders.facade';
import { OrderAnswer, VendorAnswers } from './vendor-answers';
import { HeldAnswer, ListedOrder, ListedOrderView } from './listed-order';

@Injectable()
export class FakeOrdersFacade implements OrdersFacade {
  private readonly listedAt = signal<Record<string, ListedOrderView[]>>({});
  private readonly failedAt = signal<Record<string, boolean>>({});
  private unreachable = false;
  private refusedAs?: string;
  private readonly servedAt = new Map<string, ListedOrderView[]>();
  private readonly answers = signal<Record<string, OrderAnswer>>({});
  private readonly toSend = new Map<string, HeldAnswer>();
  private readonly handOversToSend = new Set<string>();

  today(marketId: string): Signal<ListedOrderView[]> {
    return computed(() => new VendorAnswers(this.answers()).over(this.listedAt()[marketId] ?? []));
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

  refusingAnswers(refused: string): void {
    this.refusedAs = refused;
  }

  accept(_marketId: string, orderId: string): void {
    this.hold(orderId, 'accept');
  }

  refuse(_marketId: string, orderId: string): void {
    this.hold(orderId, 'refuse');
  }

  takeBack(orderId: string): void {
    this.toSend.delete(orderId);
    this.answers.update((answers) => new VendorAnswers(answers).takenBack(orderId));
  }

  sendHeldAnswers(): void {
    this.toSend.forEach((answer, orderId) => this.answers.update((answers) => this.sent(new VendorAnswers(answers), orderId, answer)));
    this.toSend.clear();
  }

  handOverWithoutCode(_marketId: string, orderId: string): void {
    this.handOversToSend.add(orderId);
    this.answers.update((answers) => new VendorAnswers(answers).handedOver(orderId));
  }

  sendHandOvers(): void {
    if (this.unreachable) {
      this.handOversToSend.forEach((orderId) => this.answers.update((answers) => ({ ...answers, [orderId]: { unsent: true } })));
    }
    this.handOversToSend.clear();
  }

  dismiss(orderId: string): void {
    this.answers.update((answers) => new VendorAnswers(answers).dismissed(orderId));
  }

  load(marketId: string): void {
    this.failedAt.update((failedAt) => ({ ...failedAt, [marketId]: this.unreachable }));
    if (!this.unreachable) {
      this.listedAt.update((listedAt) => ({ ...listedAt, [marketId]: this.servedAt.get(marketId) ?? [] }));
    }
  }

  private hold(orderId: string, answer: HeldAnswer): void {
    this.toSend.set(orderId, answer);
    this.answers.update((answers) => new VendorAnswers(answers).held(orderId, answer));
  }

  private sent(answers: VendorAnswers, orderId: string, answer: HeldAnswer): Record<string, OrderAnswer> {
    if (this.unreachable) {
      return answers.unsent(orderId);
    }
    return this.refusedAs ? answers.refused(orderId, this.refusedAs) : answers.taken(orderId, answer);
  }
}
