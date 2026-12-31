import { Aggregate } from '@market-miam/event-sourcing';
import { Instant, LocalDate, LocalTime } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import {
  ItemMarkedAsAvailable,
  ItemMarkedAsSoldOut,
  MarketDayBilanRecorded,
  MarketDayClosed,
  MarketDayEvent,
  MarketDayMenuSet,
  MarketDayReopened,
  VariantMarkedAsAvailable,
  VariantMarkedAsSoldOut
} from './events';
import {
  ItemNotPlannedError,
  MarketDayClosedError,
  MarketDayEndedError,
  MarketDayInThePastError,
  MarketDayNotFinishedError,
  MarketDayNotTodayError,
  VariantNotPlannedError
} from './errors';
import { MarketDayId } from './market-day-id';
import { ItemOutcomes } from './item-outcomes';
import { OpeningHours } from '../calendar/schedule/opening-hours';
import { Menu } from './menu';
import { LiveMenu } from './live-menu';
import { Closure } from './closure';
import { Item, ItemId, VariantId } from '../catalogue';

export class MarketDay extends Aggregate {

  private _menu = new LiveMenu();
  private _outcomes = new ItemOutcomes();
  private _closure = Closure.none();

  // The hours come from the vendor's calendar, read by the repository — the day is
  // constituted with everything it decides on, without ever importing a schedule (ADR 0051).
  constructor(private readonly _id: MarketDayId,
              private readonly _today: LocalDate,
              private readonly _hours: OpeningHours) {
    super();
  }

  apply(event: MarketDayEvent): void {
    this._menu = this._menu.after(event);
    this._closure = this._closure.after(event);
    switch (event.type) {
      case 'MarketDayMenuSet':
        this._outcomes = this._outcomes.keptBy(this._menu);
        break;
      case 'MarketDayBilanRecorded':
        this._outcomes = new ItemOutcomes(event.payload.outcomes);
        break;
      case 'MarketDayReopened':
        // Decision 30: the day kept going, so every judgment made about it is stale. Same
        // shape as MarketDayMenuSet pruning the outcomes above.
        this._outcomes = new ItemOutcomes();
        break;
      case 'MarketDayClosed':
      case 'ItemMarkedAsSoldOut':
      case 'ItemMarkedAsAvailable':
      case 'VariantMarkedAsSoldOut':
      case 'VariantMarkedAsAvailable':
        break;
    }
  }

  setMenu(menu: Menu) {
    if (this.inThePast()) {
      throw new MarketDayInThePastError();
    }
    if (this._closure.isShut()) {
      throw new MarketDayClosedError();
    }
    if (this._menu.isSetTo(menu)) {
      return;
    }
    const event: MarketDayMenuSet = {
      type: 'MarketDayMenuSet',
      payload: {
        ...menu.value(),
        ...this._id.value()
      },
      version: 1
    };
    this.raise(event);
  }

  // Stricter than setMenu's past-only guard: planning ahead is legal, availability is a
  // claim about right now (LIVE-MODE-PLAN.md decision 16). A re-statement of the current
  // state appends nothing, or a duplicate event would corrupt the availability timeline
  // (decision 36; same stance as setMenu unchanged).
  markItemAsSoldOut(itemId: ItemId, dish: Item, soldOutAt: Instant) {
    this.assertMarkable(itemId);
    dish.confirmSoldWhole();
    if (this._menu.ofDish(itemId).isMarkedSoldOut()) {
      return;
    }
    const event: ItemMarkedAsSoldOut = {
      type: 'ItemMarkedAsSoldOut',
      payload: { itemId: itemId.value(), ...this.stampedAt(soldOutAt.inParis().time()), soldOutAt: soldOutAt.value() },
      version: 1
    };
    this.raise(event);
  }

  markItemAsAvailable(itemId: ItemId, dish: Item, time: LocalTime) {
    this.assertMarkable(itemId);
    if (!this._menu.ofDish(itemId).isMarkedSoldOut()) {
      dish.confirmSoldWhole();
      return;
    }
    const event: ItemMarkedAsAvailable = {
      type: 'ItemMarkedAsAvailable',
      payload: { itemId: itemId.value(), ...this.stampedAt(time) },
      version: 1
    };
    this.raise(event);
  }

  markVariantAsSoldOut(itemId: ItemId, variantId: VariantId, dish: Item, soldOutAt: Instant) {
    this.assertMarkable(itemId);
    dish.confirmOffers(variantId);
    if (!this._menu.offers(itemId, variantId)) {
      throw new VariantNotPlannedError();
    }
    if (this._menu.ofDish(itemId).isVariantMarkedSoldOut(variantId)) {
      return;
    }
    const event: VariantMarkedAsSoldOut = {
      type: 'VariantMarkedAsSoldOut',
      payload: { itemId: itemId.value(), variantId: variantId.value(), ...this.stampedAt(soldOutAt.inParis().time()), soldOutAt: soldOutAt.value() },
      version: 1
    };
    this.raise(event);
  }

  markVariantAsAvailable(itemId: ItemId, variantId: VariantId, dish: Item, time: LocalTime) {
    this.assertMarkable(itemId);
    dish.confirmOffers(variantId);
    if (!this._menu.ofDish(itemId).isVariantMarkedSoldOut(variantId)) {
      return;
    }
    const event: VariantMarkedAsAvailable = {
      type: 'VariantMarkedAsAvailable',
      payload: { itemId: itemId.value(), variantId: variantId.value(), ...this.stampedAt(time) },
      version: 1
    };
    this.raise(event);
  }

  // One set of guards for every mark: the pair drifted apart once already, when decision
  // 29's closed guard had to be added to each by hand.
  private assertMarkable(itemId: ItemId): void {
    if (this.notToday()) {
      throw new MarketDayNotTodayError();
    }
    if (this._closure.isShut()) {
      throw new MarketDayClosedError();
    }
    if (!this._menu.includes(itemId)) {
      throw new ItemNotPlannedError();
    }
  }

  // The bilan (decisions 72, 73): what the vendor says about how the day sold, once it is
  // theirs to look back on. Set whole and replacing, like setMenu above — so an unchanged
  // reckoning appends nothing, and a line naming a dish the menu never carried refuses the
  // whole submit rather than half-recording it.
  recordBilan(outcomes: ItemOutcomes, time: LocalTime) {
    if (!this.isFinished(time)) {
      throw new MarketDayNotFinishedError();
    }
    if (!outcomes.everyItemOn(this._menu)) {
      throw new ItemNotPlannedError();
    }
    if (outcomes.equals(this._outcomes)) {
      return;
    }
    const event: MarketDayBilanRecorded = {
      type: 'MarketDayBilanRecorded',
      payload: { outcomes: outcomes.value(), ...this._id.value() },
      version: 1
    };
    this.raise(event);
  }

  streamIdFor(vendorId: VendorId): string {
    return this._id.streamIdFor(vendorId);
  }

  close(time: LocalTime) {
    if (this.notToday()) {
      throw new MarketDayNotTodayError();
    }
    if (this._closure.isShut()) {
      return;
    }
    const event: MarketDayClosed = {
      type: 'MarketDayClosed',
      payload: this.stampedAt(time),
      version: 1
    };
    this.raise(event);
  }

  reopen(time: LocalTime) {
    if (this.notToday()) {
      throw new MarketDayNotTodayError();
    }
    if (this.hasEnded(time)) {
      throw new MarketDayEndedError();
    }
    if (!this._closure.isShut()) {
      return;
    }
    const event: MarketDayReopened = {
      type: 'MarketDayReopened',
      payload: this.stampedAt(time),
      version: 1
    };
    this.raise(event);
  }

  // Which day, and when on it — the four timestamped events all carry exactly this, and
  // spelled out per event it drifted (decision 35 puts the clock on the server).
  private stampedAt(time: LocalTime): { marketId: string; date: string; time: string } {
    return { ...this._id.value(), time: time.value() };
  }

  private inThePast(): boolean {
    return this._id.isBefore(this._today);
  }

  private hasEnded(time: LocalTime): boolean {
    return time.isAfter(this._hours.closing());
  }

  // Decision 69: the stand is shut, the clock ran out, or the day is simply behind us. The
  // last clause is what lets the bilan outlive midnight — `hasEnded` compares a wall-clock
  // time against this day's closing, so without it Saturday's 14:30 market reads as still
  // running at 09:00 on Sunday. The only rule the domain keeps about staleness is none:
  // how far back a bilan is still offered is the query's to say, not the aggregate's.
  private isFinished(time: LocalTime): boolean {
    return !this._closure.calledOff(this._hours) && (this._closure.isShut() || this.inThePast() || this.hasEnded(time));
  }

  private notToday(): boolean {
    return !this._id.isOn(this._today);
  }
}
