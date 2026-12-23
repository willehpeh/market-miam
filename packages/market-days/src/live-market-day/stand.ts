import { ItemId, VariantId } from '../catalogue';
import { LeftOffVariants, MarketDayEvent, Menu } from '../market-day';
import { MenuAvailability } from '../market-day/menu-availability';
import { MarketDayPhase } from '../market-schedule-view/market-day-clock';
import { CatalogueViewItem } from '../catalogue-view/catalogue-view';
import { LiveDish, LiveMarketDay } from './live-market-day';

export class Stand {
  private _menu = new Menu([]);
  private _availability = new MenuAvailability();
  private _closed = false;

  apply(event: MarketDayEvent): void {
    switch (event.type) {
      case 'MarketDayMenuSet':
        this._menu = new Menu(event.payload.itemIds.map(itemId => new ItemId(itemId)), LeftOffVariants.from(event.payload.leftOffVariantIds ?? {}));
        this._availability = this._availability.onMenu(this._menu);
        break;
      case 'ItemMarkedAsSoldOut':
        this._availability = this._availability.markedSoldOut(new ItemId(event.payload.itemId));
        break;
      case 'ItemMarkedAsAvailable':
        this._availability = this._availability.markedAvailable(new ItemId(event.payload.itemId));
        break;
      case 'MarketDayClosed':
        this._closed = true;
        break;
      case 'MarketDayReopened':
        this._closed = false;
        break;
      case 'VariantMarkedAsSoldOut':
        this._availability = this._availability.markedVariantSoldOut(new ItemId(event.payload.itemId), new VariantId(event.payload.variantId));
        break;
      case 'VariantMarkedAsAvailable':
        this._availability = this._availability.markedVariantAvailable(new ItemId(event.payload.itemId), new VariantId(event.payload.variantId));
        break;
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
    const availability = this._availability.ofDish(itemId);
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
