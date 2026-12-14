import { LocalTime } from '@market-miam/common';
import { ItemId, VariantId } from '../catalogue';
import { MarketDayEvent, Menu } from '../market-day';
import { SoldOutItems } from '../market-day/sold-out-items';
import { SoldOutVariants } from '../market-day/sold-out-variants';
import { Pause, pauseOf } from '../market-day/pause';
import { MarketDayPhase } from '../market-schedule-view/market-day-clock';
import { CatalogueViewItem } from '../catalogue-view/catalogue-view';
import { LiveDish, LiveMarketDay } from './live-market-day';

export class Stand {
  private _menu = new Menu([]);
  private _soldOut = new SoldOutItems();
  private _soldOutVariants = new SoldOutVariants();
  private _closed = false;
  private _pause: Pause = pauseOf();

  apply(event: MarketDayEvent): void {
    switch (event.type) {
      case 'MarketDayMenuSet':
        this._menu = new Menu(event.payload.itemIds.map(itemId => new ItemId(itemId)));
        this._soldOut = this._soldOut.keptBy(this._menu);
        this._soldOutVariants = this._soldOutVariants.keptBy(this._menu);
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
      case 'MarketDayBilanRecorded':
        break;
    }
  }

  answer(phase: MarketDayPhase, pricedCatalogue: CatalogueViewItem[], usualVatBasisPoints: number | undefined, takesOrders: boolean, endsAt: string, time: LocalTime): LiveMarketDay {
    return {
      dishes: pricedCatalogue
        .filter(item => this._menu.includes(new ItemId(item.itemId)))
        .map(item => this.dishFrom(item, usualVatBasisPoints)),
      closed: this._closed,
      phase,
      takesOrders,
      endsAt,
      pause: this._pause.viewAt(time),
    };
  }

  private dishFrom(item: CatalogueViewItem, usualVatBasisPoints: number | undefined): LiveDish {
    const itemId = new ItemId(item.itemId);
    const soldOutWhole = this._soldOut.includes(itemId);
    const variants = item.variants?.map(({ id, name, price }) => ({
      name,
      price,
      soldOut: soldOutWhole || this._soldOutVariants.includes(itemId, new VariantId(id)),
    }));
    return {
      itemId: item.itemId,
      name: item.name,
      price: item.price,
      variants,
      vatBasisPoints: item.vatBasisPoints ?? usualVatBasisPoints,
      soldOut: soldOutWhole || (variants?.every(variant => variant.soldOut) ?? false),
    };
  }
}
