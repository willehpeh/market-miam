import { Aggregate } from '@market-miam/event-sourcing';
import { LocalDate, LocalTime } from '@market-miam/common';
import { VendorId } from '@market-miam/shared-kernel';
import {
  ItemMarkedAsAvailable,
  ItemMarkedAsSoldOut,
  MarketDayBilanRecorded,
  MarketDayClosed,
  MarketDayEvent,
  MarketDayMenuSet,
  MarketDayReopened,
  OnlineOrdersPaused,
  OnlineOrdersResumed,
  VariantMarkedAsAvailable,
  VariantMarkedAsSoldOut
} from './events';
import {
  ItemNotPlannedError,
  MarketDayClosedError,
  MarketDayEndedError,
  MarketDayInThePastError,
  MarketDayNotFinishedError,
  MarketDayNotTodayError
} from './errors';
import { MarketDayId } from './market-day-id';
import { ItemOutcomes } from './item-outcomes';
import { OpeningHours } from '../calendar/schedule/opening-hours';
import { Menu } from './menu';
import { Pause, pauseOf } from './pause';
import { SoldOutItems } from './sold-out-items';
import { SoldOutVariants } from './sold-out-variants';
import { Item, ItemId, VariantId } from '../catalogue';

export class MarketDay extends Aggregate {

  private _menu = new Menu([]);
  private _soldOut = new SoldOutItems();
  private _soldOutVariants = new SoldOutVariants();
  private _outcomes = new ItemOutcomes();
  private _closed = false;
  // When the stand shut, not just that it did: shutting before the market opened is a
  // different fact from packing up early (decision 75), and a boolean cannot tell them apart.
  private _closedAt?: LocalTime;
  private _pause: Pause = pauseOf();

  // The hours come from the vendor's calendar, read by the repository — the day is
  // constituted with everything it decides on, without ever importing a schedule (ADR 0051).
  constructor(private readonly _id: MarketDayId,
              private readonly _today: LocalDate,
              private readonly _hours: OpeningHours) {
    super();
  }

  apply(event: MarketDayEvent): void {
    switch (event.type) {
      // Everything keyed by item is pruned to the new menu. A dish taken off and put back
      // must come back blank, or the no-op guards below swallow the vendor's next tap on it
      // — the same defect in both collections, and in any third one added here.
      case 'MarketDayMenuSet':
        this._menu = new Menu(event.payload.itemIds.map(itemId => new ItemId(itemId)));
        this._soldOut = this._soldOut.keptBy(this._menu);
        this._soldOutVariants = this._soldOutVariants.keptBy(this._menu);
        this._outcomes = this._outcomes.keptBy(this._menu);
        break;
      case 'ItemMarkedAsSoldOut':
        this._soldOut = this._soldOut.with(new ItemId(event.payload.itemId));
        break;
      case 'MarketDayBilanRecorded':
        this._outcomes = new ItemOutcomes(event.payload.outcomes);
        break;
      case 'ItemMarkedAsAvailable':
        this._soldOut = this._soldOut.without(new ItemId(event.payload.itemId));
        break;
      case 'MarketDayClosed':
        this._closed = true;
        this._closedAt = new LocalTime(event.payload.time);
        break;
      case 'MarketDayReopened':
        this._closed = false;
        this._closedAt = undefined;
        // Decision 30: the day kept going, so every judgment made about it is stale. Same
        // shape as MarketDayMenuSet pruning sold-out above.
        this._outcomes = new ItemOutcomes();
        break;
      case 'OnlineOrdersPaused':
        this._pause = pauseOf(event.payload);
        break;
      case 'OnlineOrdersResumed':
        this._pause = pauseOf();
        break;
      case 'VariantMarkedAsSoldOut':
        this._soldOutVariants = this._soldOutVariants.with(new ItemId(event.payload.itemId), new VariantId(event.payload.variantId));
        break;
      case 'VariantMarkedAsAvailable':
        this._soldOutVariants = this._soldOutVariants.without(new ItemId(event.payload.itemId), new VariantId(event.payload.variantId));
        break;
    }
  }

  setMenu(menu: Menu) {
    if (this.inThePast()) {
      throw new MarketDayInThePastError();
    }
    if (this._closed) {
      throw new MarketDayClosedError();
    }
    if (menu.equals(this._menu)) {
      return;
    }
    const event: MarketDayMenuSet = {
      type: 'MarketDayMenuSet',
      payload: {
        itemIds: menu.value(),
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
  markItemAsSoldOut(itemId: ItemId, dish: Item, time: LocalTime) {
    this.assertMarkable(itemId);
    dish.confirmSoldWhole();
    if (this._soldOut.includes(itemId)) {
      return;
    }
    const event: ItemMarkedAsSoldOut = {
      type: 'ItemMarkedAsSoldOut',
      payload: { itemId: itemId.value(), ...this.stampedAt(time) },
      version: 1
    };
    this.raise(event);
  }

  markItemAsAvailable(itemId: ItemId, dish: Item, time: LocalTime) {
    this.assertMarkable(itemId);
    if (!this._soldOut.includes(itemId)) {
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

  markVariantAsSoldOut(itemId: ItemId, variantId: VariantId, dish: Item, time: LocalTime) {
    this.assertMarkable(itemId);
    dish.confirmOffers(variantId);
    if (this._soldOutVariants.includes(itemId, variantId)) {
      return;
    }
    const event: VariantMarkedAsSoldOut = {
      type: 'VariantMarkedAsSoldOut',
      payload: { itemId: itemId.value(), variantId: variantId.value(), ...this.stampedAt(time) },
      version: 1
    };
    this.raise(event);
  }

  markVariantAsAvailable(itemId: ItemId, variantId: VariantId, dish: Item, time: LocalTime) {
    this.assertMarkable(itemId);
    dish.confirmOffers(variantId);
    if (!this._soldOutVariants.includes(itemId, variantId)) {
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
    if (this._closed) {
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
    if (this._closed) {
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
    if (!this._closed) {
      return;
    }
    const event: MarketDayReopened = {
      type: 'MarketDayReopened',
      payload: this.stampedAt(time),
      version: 1
    };
    this.raise(event);
  }

  pauseOnlineOrders(time: LocalTime, until?: LocalTime) {
    if (this.notToday()) {
      throw new MarketDayNotTodayError();
    }
    if (this.hasEnded(time)) {
      throw new MarketDayEndedError();
    }
    if (this._closed) {
      throw new MarketDayClosedError();
    }
    const event: OnlineOrdersPaused = {
      type: 'OnlineOrdersPaused',
      payload: { ...this.stampedAt(time), until: until?.value() },
      version: 1
    };
    this.raise(event);
  }

  resumeOnlineOrders(time: LocalTime) {
    if (this.notToday()) {
      throw new MarketDayNotTodayError();
    }
    if (!this._pause.holdsAt(time)) {
      return;
    }
    const event: OnlineOrdersResumed = {
      type: 'OnlineOrdersResumed',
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
    return !this.calledOff() && (this._closed || this.inThePast() || this.hasEnded(time));
  }

  // Decision 75: a stand shut before its market opened was called off, not traded — the
  // vendor never stood there, so the day is never finished and never judged, whatever the
  // clock does to it later. Closing at 11h on a market that opened at 8h is the opposite
  // fact, and still ends the day.
  private calledOff(): boolean {
    return !!this._closedAt && this._hours.opening().isAfter(this._closedAt);
  }

  private notToday(): boolean {
    return !this._id.isOn(this._today);
  }
}
