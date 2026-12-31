import { signal } from '@angular/core';
import { MarketDay } from '../market-days/market-day';
import { MarketDayFacade } from '../market-days/market-day.facade';
import { ListedOrderLineView } from './listed-order';
import { ranOutChoiceOf } from './ran-out-choice';
import { WaitingOrders } from './waiting-orders';

export class RanOutSelection {
  private readonly ticked = signal<number[]>([]);

  constructor(readonly lines: ListedOrderLineView[]) {}

  toggle(line: number): void {
    this.ticked.update((ticked) => (ticked.includes(line) ? ticked.filter((other) => other !== line) : [...ticked, line]));
  }

  isTicked(line: number): boolean {
    return this.ticked().includes(line);
  }

  count(): number {
    return this.ticked().length;
  }

  refusedAmong(waiting: WaitingOrders): number {
    return waiting.askingForAnyOf(this.chosen().flatMap((choice) => choice.choices()));
  }

  markSoldOut(marketDays: MarketDayFacade, day: MarketDay): void {
    this.chosen().forEach((choice) => choice.markSoldOut(marketDays, day));
  }

  private chosen() {
    return this.ticked().map((line) => ranOutChoiceOf(this.lines[line]));
  }
}
