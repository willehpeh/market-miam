import { MenuChoice } from './menu-choice';
import { formatTime, longDate, timeRange } from '../core/french-date';
import { ItemOutcome, MarketDayView } from './market-days';
import { Dish } from '../catalogue/dish';
import { Offering, offeringsOf } from './offering';

/**
 * One market on one date, as the server says it stands. Every question a screen asks of a
 * day is answered here, off the server-said phase and the facts the vendor set: the device
 * clock decides nothing the vendor can do, only when a pause's banner goes (decisions 21, 27, 77).
 */
export type DayPhase = { kind: 'opensAt'; time: string } | { kind: 'live' } | { kind: 'ended' } | { kind: 'none' };

export class MarketDay {
  constructor(private readonly view: MarketDayView) {}

  marketId(): string {
    return this.view.marketId;
  }

  date(): string {
    return this.view.date;
  }

  // Both halves, always: two markets can share a date (decision 25).
  isOn(marketId: string, date: string): boolean {
    return this.view.marketId === marketId && this.view.date === date;
  }

  label(): string {
    return longDate(this.view.day, this.view.date);
  }

  marketName(): string {
    return this.view.market.name;
  }

  hours(): string {
    return timeRange(this.view);
  }

  opensAt(): string {
    return this.view.startTime ? formatTime(this.view.startTime) : '';
  }

  startsAt(): string | undefined {
    return this.view.startTime;
  }

  endsAt(): string | undefined {
    return this.view.endTime;
  }

  nextPhaseInMs(): number | undefined {
    return this.view.nextPhaseInMs;
  }

  isAbsent(): boolean {
    return this.view.absent;
  }

  phase(): DayPhase {
    if (this.isClosed()) {
      return { kind: 'none' };
    }
    if (this.isAfterHours()) {
      return { kind: 'ended' };
    }
    if (this.isBroadcasting()) {
      return { kind: 'live' };
    }
    if (this.isAwaitingStart()) {
      return { kind: 'opensAt', time: this.opensAt() };
    }
    return { kind: 'none' };
  }

  isClosed(): boolean {
    return this.view.closed;
  }

  wasCalledOff(): boolean {
    return this.view.calledOff;
  }

  // Three of decision 56's five phases are today, either side of the market's hours.
  isToday(): boolean {
    return this.view.phase === 'due' || this.view.phase === 'trading' || this.view.phase === 'over';
  }

  isTrading(): boolean {
    return this.view.phase === 'trading';
  }

  awaitsItsOpening(): boolean {
    return this.view.phase === 'due' && !this.isClosed();
  }

  isOpenForOrders(): boolean {
    return this.isTrading() && !this.isClosed();
  }

  isAfterHours(): boolean {
    return this.view.phase === 'over';
  }

  // The vendor's doorway (decision 27): a planned today is run from the live screen, and
  // anything else from the dashboard.
  hasLiveScreen(): boolean {
    return this.isToday() && this.hasMenu();
  }

  // What the pre-live banner names, and what the live screen's timer re-asks about.
  isAwaitingStart(): boolean {
    return this.hasLiveScreen() && this.view.phase === 'due';
  }

  // What the customer's page reads, and so what the En direct receipt claims (decisions
  // 26, 37): being at the market is not enough, since an empty menu broadcasts nothing.
  isBroadcasting(): boolean {
    return this.isTrading() && this.hasMenu();
  }

  // Closed, ended or past (decision 69), but never called off before it opened: that day
  // was never traded, so there is nothing to judge (decision 75).
  canBeJudged(): boolean {
    return !this.view.calledOff && (this.view.closed || this.view.phase === 'over' || this.view.phase === 'past');
  }

  // Shut by the vendor or ended by the clock, after which the rows stop being availability
  // controls (decision 48). Wider than canBeJudged: a called-off day is shut too, and the
  // aggregate refuses a mark on it.
  hasEnded(): boolean {
    return this.isClosed() || this.canBeJudged();
  }

  menuItemIds(): readonly string[] {
    return this.view.itemIds;
  }

  menuChoice(): MenuChoice {
    return MenuChoice.of(this.view.itemIds, this.view.leftOffVariantIds);
  }

  // In catalogue order. An id the catalogue has since retired drops out, as the API's own
  // readers ignore it.
  menuOf(catalogue: readonly Dish[]): Dish[] {
    const onMenu = new Set(this.view.itemIds);
    return catalogue.filter((dish) => onMenu.has(dish.itemId()));
  }

  isSoldOut(itemId: string): boolean {
    return this.view.soldOutItemIds.includes(itemId);
  }

  isVariantSoldOut(itemId: string, variantId: string): boolean {
    return this.view.soldOutVariantIds[itemId]?.includes(variantId) ?? false;
  }

  isJudged(menu: readonly Dish[]): boolean {
    return menu.length > 0 && menu.every((dish) => dish.itemId() in this.view.outcomes);
  }

  // The service log's sold-out marks, a dish with variants once every variant sold out,
  // under the recorded bilan, which outranks them: a vendor who already overrode a mark
  // should not meet it again on a second visit (decisions 49, 72).
  outcomesSoFar(menu: readonly Dish[]): Record<string, ItemOutcome> {
    const soldOut = Object.fromEntries(
      menu
        .filter((dish) => this.offeringsOf(dish).every((offering) => offering.isSoldOutOn(this)))
        .map((dish): [string, ItemOutcome] => [dish.itemId(), 'sold_out']),
    );
    return { ...soldOut, ...this.view.outcomes };
  }

  // What the day sells of a dish: the dish whole, or each of its formats the menu offers.
  offeringsOf(dish: Dish): Offering[] {
    return offeringsOf(dish).filter((offering) => offering.isOnTheMenuOf(this));
  }

  withMenu(itemIds: string[], leftOffVariantIds?: Record<string, string[]>): MarketDay {
    return new MarketDay({ ...this.view, itemIds, leftOffVariantIds });
  }

  withAvailability(itemId: string, { soldOut }: { soldOut: boolean }): MarketDay {
    const others = this.view.soldOutItemIds.filter((id) => id !== itemId);
    return new MarketDay({ ...this.view, soldOutItemIds: soldOut ? [...others, itemId] : others });
  }

  withVariantAvailability(itemId: string, variantId: string, { soldOut }: { soldOut: boolean }): MarketDay {
    const others = (this.view.soldOutVariantIds[itemId] ?? []).filter((id) => id !== variantId);
    return new MarketDay({
      ...this.view,
      soldOutVariantIds: { ...this.view.soldOutVariantIds, [itemId]: soldOut ? [...others, variantId] : others },
    });
  }

  withClosure({ closed }: { closed: boolean }): MarketDay {
    return new MarketDay({ ...this.view, closed });
  }

  withOutcomes(outcomes: Record<string, ItemOutcome>): MarketDay {
    return new MarketDay({ ...this.view, outcomes });
  }

  // The view back, for the store, which holds plain data.
  value(): MarketDayView {
    return this.view;
  }

  private hasMenu(): boolean {
    return this.view.itemIds.length > 0;
  }
}
