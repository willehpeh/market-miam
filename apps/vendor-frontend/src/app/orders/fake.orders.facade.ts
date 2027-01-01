import { computed, Injectable, Signal, signal } from '@angular/core';
import { OrdersFacade } from './orders.facade';
import { OrderAct, VendorActs } from './vendor-acts';
import { ListedOrder, ListedOrderView, UnsentAnswer } from './listed-order';
import { CodeAnswer, CodeEntry } from './code-entry';
import { NO_PAUSE, OnlineOrdersPauseView } from './online-orders-pause';

@Injectable()
export class FakeOrdersFacade implements OrdersFacade {
  private readonly listedAt = signal<Record<string, ListedOrderView[]>>({});
  private readonly failedAt = signal<Record<string, boolean>>({});
  private unreachable = false;
  private limiting = false;
  private refusedAs?: string;
  private readonly servedAt = new Map<string, ListedOrderView[]>();
  private readonly acts = signal<Record<string, OrderAct>>({});
  private readonly toSend = new Map<string, UnsentAnswer>();
  private readonly handOversToSend = new Set<string>();
  private readonly answeredCodes = new Map<string, CodeAnswer>();
  private readonly entries = signal<Record<string, CodeEntry>>({});
  private answersCodesLater = false;
  private readonly codesToAnswer: { marketId: string; code: string }[] = [];
  private readonly servedPauses = new Map<string, OnlineOrdersPauseView>();
  private readonly pausedAt = signal<Record<string, OnlineOrdersPauseView>>({});
  private readonly sentPauses: { marketId: string; minutes?: number; until?: 'day-end' }[] = [];
  private readonly sentResumptions: { marketId: string }[] = [];

  today(marketId: string): Signal<ListedOrderView[]> {
    return computed(() => new VendorActs(this.acts()).over(this.listedAt()[marketId] ?? []));
  }

  newOrderCount(marketId: string): Signal<number> {
    return computed(() => this.today(marketId)().filter((order) => new ListedOrder(order).isToAnswer()).length);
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

  answeringCode(code: string, answer: CodeAnswer): void {
    this.answeredCodes.set(code, answer);
  }

  limitingCodes(): void {
    this.limiting = true;
  }

  answerCodesLater(): void {
    this.answersCodesLater = true;
  }

  answerTheCodes(): void {
    this.codesToAnswer.splice(0).forEach(({ marketId, code }) => this.answerCode(marketId, code));
  }

  enterCode(marketId: string, code: string): void {
    this.entries.update((entries) => Object.fromEntries(Object.entries(entries).filter(([market]) => market !== marketId)));
    if (this.answersCodesLater) {
      this.codesToAnswer.push({ marketId, code });
    } else {
      this.answerCode(marketId, code);
    }
  }

  private answerCode(marketId: string, code: string): void {
    const answer = this.answerTo(code);
    this.entries.update((entries) => ({ ...entries, [marketId]: { code, ...answer } }));
  }

  codeEntry(marketId: string): Signal<CodeEntry | undefined> {
    return computed(() => this.entries()[marketId]);
  }

  with(marketId: string, orders: ListedOrderView[]): void {
    this.servedAt.set(marketId, orders);
  }

  refusingAnswers(refused: string): void {
    this.refusedAs = refused;
  }

  accept(_marketId: string, orderId: string): void {
    this.delay(orderId, 'accept');
  }

  takeBack(orderId: string): void {
    this.toSend.delete(orderId);
    this.acts.update((acts) => new VendorActs(acts).takenBack(orderId));
  }

  sendUnsentAnswers(): void {
    this.toSend.forEach((answer, orderId) => this.acts.update((acts) => this.sent(new VendorActs(acts), orderId, answer)));
    this.toSend.clear();
  }

  handOverWithoutCode(_marketId: string, orderId: string): void {
    this.handOversToSend.add(orderId);
    this.acts.update((acts) => new VendorActs(acts).handedOver(orderId));
  }

  sendHandOvers(): void {
    if (this.unreachable) {
      this.handOversToSend.forEach((orderId) => this.acts.update((acts) => new VendorActs(acts).failedToSend(orderId)));
    }
    this.handOversToSend.clear();
  }

  dismiss(orderId: string): void {
    this.acts.update((acts) => new VendorActs(acts).dismissed(orderId));
  }

  load(marketId: string): void {
    this.failedAt.update((failedAt) => ({ ...failedAt, [marketId]: this.unreachable }));
    if (!this.unreachable) {
      this.listedAt.update((listedAt) => ({ ...listedAt, [marketId]: this.servedAt.get(marketId) ?? [] }));
    }
  }

  loadOnlineOrdersPause(marketId: string): void {
    const pause = this.unreachable ? NO_PAUSE : (this.servedPauses.get(marketId) ?? NO_PAUSE);
    this.pausedAt.update((pausedAt) => ({ ...pausedAt, [marketId]: pause }));
  }

  pausing(marketId: string, pause: OnlineOrdersPauseView): void {
    this.servedPauses.set(marketId, pause);
  }

  onlineOrdersPause(marketId: string): Signal<OnlineOrdersPauseView> {
    return computed(() => this.pausedAt()[marketId] ?? NO_PAUSE);
  }

  pauseOnlineOrders(marketId: string, minutes?: number): void {
    this.sentPauses.push({ marketId, minutes });
  }

  pauseOnlineOrdersUntilDayEnd(marketId: string): void {
    this.sentPauses.push({ marketId, until: 'day-end' });
  }

  resumeOnlineOrders(marketId: string): void {
    this.sentResumptions.push({ marketId });
  }

  pauses(): { marketId: string; minutes?: number; until?: 'day-end' }[] {
    return this.sentPauses;
  }

  resumptions(): { marketId: string }[] {
    return this.sentResumptions;
  }

  private answerTo(code: string): CodeAnswer {
    if (this.unreachable) {
      return { outcome: 'failed-to-send' };
    }
    return this.limiting ? { outcome: 'too-many' } : (this.answeredCodes.get(code) ?? { outcome: 'unmatched' });
  }

  private delay(orderId: string, answer: UnsentAnswer): void {
    this.toSend.set(orderId, answer);
    this.acts.update((acts) => new VendorActs(acts).delayed(orderId, answer));
  }

  private sent(acts: VendorActs, orderId: string, answer: UnsentAnswer): Record<string, OrderAct> {
    if (this.unreachable) {
      return acts.failedToSend(orderId);
    }
    return this.refusedAs ? acts.refused(orderId, this.refusedAs) : acts.taken(orderId, answer);
  }
}
