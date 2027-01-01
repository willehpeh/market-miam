import { ItemId, VariantId } from '../catalogue';
import { MarketDayEvent } from '../market-day';
import { LiveMenu } from '../market-day/live-menu';
import { Closure } from '../market-day/closure';
import { MarketDayPhase } from '../market-schedule-view/market-day-clock';
import { CatalogueViewItem } from '../catalogue-view/catalogue-view';
import { LiveDish, LiveMarketDay } from './live-market-day';

export class Stand {
  private _menu = new LiveMenu();
  private _closure = Closure.none();

  apply(event: MarketDayEvent): void {
    this._menu = this._menu.after(event);
    this._closure = this._closure.after(event);
  }

  answer(phase: MarketDayPhase, pricedCatalogue: CatalogueViewItem[], usualVatBasisPoints: number | undefined, hours: Pick<LiveMarketDay, 'opensAt' | 'endsAt'>): LiveMarketDay {
    return {
      dishes: pricedCatalogue
        .filter(item => this._menu.includes(new ItemId(item.itemId)))
        .map(item => this.dishFrom(item, usualVatBasisPoints)),
      closed: this._closure.isShut(),
      phase,
      usualVatRateSet: usualVatBasisPoints !== undefined,
      ...hours,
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
