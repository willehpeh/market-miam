import { ItemId, VariantId } from '../catalogue';
import { MarketDayEvent } from '../market-day';
import { LiveMenu } from '../market-day/live-menu';
import { MarketDayPhase } from '../market-schedule-view/market-day-clock';
import { CatalogueViewItem } from '../catalogue-view/catalogue-view';
import { LiveDish, LiveMarketDay } from './live-market-day';

export class Stand {
  private _menu = new LiveMenu();
  private _closed = false;

  apply(event: MarketDayEvent): void {
    this._menu = this._menu.after(event);
    switch (event.type) {
      case 'MarketDayClosed':
        this._closed = true;
        break;
      case 'MarketDayReopened':
        this._closed = false;
        break;
      case 'MarketDayMenuSet':
      case 'ItemMarkedAsSoldOut':
      case 'ItemMarkedAsAvailable':
      case 'VariantMarkedAsSoldOut':
      case 'VariantMarkedAsAvailable':
      case 'MarketDayBilanRecorded':
        break;
    }
  }

  answer(phase: MarketDayPhase, pricedCatalogue: CatalogueViewItem[], usualVatBasisPoints: number | undefined, endsAt: string): LiveMarketDay {
    return {
      dishes: pricedCatalogue
        .filter(item => this._menu.includes(new ItemId(item.itemId)))
        .map(item => this.dishFrom(item, usualVatBasisPoints)),
      closed: this._closed,
      phase,
      usualVatRateSet: usualVatBasisPoints !== undefined,
      endsAt,
    };
  }

  private dishFrom(item: CatalogueViewItem, usualVatBasisPoints: number | undefined): LiveDish {
    const itemId = new ItemId(item.itemId);
    const availability = this._menu.ofDish(itemId);
    const variants = item.variants?.filter(({ id }) => this._menu.offers(itemId, new VariantId(id)));
    return {
      itemId: item.itemId,
      name: item.name,
      price: item.price,
      variants: variants?.map(({ id, name, price }) => ({ id, name, price, soldOut: availability.isVariantSoldOut(new VariantId(id)) })),
      vatBasisPoints: item.vatBasisPoints ?? usualVatBasisPoints,
      soldOut: availability.isSoldOutAcross(variants?.map(({ id }) => new VariantId(id)) ?? []),
    };
  }
}
