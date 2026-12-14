import { LocalTime } from '@market-miam/common';
import { ItemId } from '../catalogue';
import { MarketDayEvent, Menu } from '../market-day';
import { SoldOutItems } from '../market-day/sold-out-items';
import { NoPause, Pause, pauseUntil } from '../market-day/pause';
import { MarketDayPhase } from '../market-schedule-view/market-day-clock';
import { CatalogueViewItem } from '../catalogue-view/catalogue-view';
import { LiveMarketDay } from './live-market-day';

export class Stand {
  private _menu = new Menu([]);
  private _soldOut = new SoldOutItems();
  private _closed = false;
  private _pause: Pause = new NoPause();

  apply(event: MarketDayEvent): void {
    switch (event.type) {
      case 'MarketDayMenuSet':
        this._menu = new Menu(event.payload.itemIds.map(itemId => new ItemId(itemId)));
        break;
      case 'ItemMarkedAsSoldOut':
        this._soldOut = this._soldOut.with(new ItemId(event.payload.itemId));
        break;
      case 'ItemMarkedAsAvailable':
        this._soldOut = this._soldOut.without(new ItemId(event.payload.itemId));
        break;
      case 'MarketDayClosed':
        this._closed = true;
        break;
      case 'MarketDayReopened':
        this._closed = false;
        break;
      case 'OnlineOrdersPaused':
        this._pause = pauseUntil(event.payload.until);
        break;
      case 'OnlineOrdersResumed':
        this._pause = new NoPause();
        break;
      case 'MarketDayBilanRecorded':
        break;
    }
  }

  answer(phase: MarketDayPhase, pricedCatalogue: CatalogueViewItem[], usualVatBasisPoints: number | undefined, takesOrders: boolean, endsAt: string, time: LocalTime): LiveMarketDay {
    return {
      dishes: pricedCatalogue
        .filter(item => this._menu.includes(new ItemId(item.itemId)))
        .map(item => ({
          itemId: item.itemId,
          name: item.name,
          price: item.price,
          variants: item.variants?.map(({ name, price }) => ({ name, price })),
          vatBasisPoints: item.vatBasisPoints ?? usualVatBasisPoints,
          soldOut: this._soldOut.includes(new ItemId(item.itemId)),
        })),
      closed: this._closed,
      phase,
      takesOrders,
      endsAt,
      pause: this._pause.seenAt(time),
    };
  }
}
