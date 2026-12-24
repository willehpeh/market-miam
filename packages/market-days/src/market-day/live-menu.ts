import { ItemId, VariantId } from '../catalogue';
import { DishAvailability } from './dish-availability';
import { MarketDayEvent } from './events';
import { Menu } from './menu';
import { MenuAvailability } from './menu-availability';

export class LiveMenu {
  constructor(
    private readonly _menu = new Menu([]),
    private readonly _availability = new MenuAvailability(),
  ) {}

  after(event: MarketDayEvent): LiveMenu {
    switch (event.type) {
      case 'MarketDayMenuSet':
        return this.setTo(Menu.recordedIn(event.payload));
      case 'ItemMarkedAsSoldOut':
        return this.available(this._availability.markedSoldOut(new ItemId(event.payload.itemId)));
      case 'ItemMarkedAsAvailable':
        return this.available(this._availability.markedAvailable(new ItemId(event.payload.itemId)));
      case 'VariantMarkedAsSoldOut':
        return this.available(this._availability.markedVariantSoldOut(new ItemId(event.payload.itemId), new VariantId(event.payload.variantId)));
      case 'VariantMarkedAsAvailable':
        return this.available(this._availability.markedVariantAvailable(new ItemId(event.payload.itemId), new VariantId(event.payload.variantId)));
      case 'MarketDayClosed':
      case 'MarketDayReopened':
      case 'MarketDayBilanRecorded':
        return this;
    }
  }

  isSetTo(menu: Menu): boolean {
    return menu.equals(this._menu);
  }

  includes(itemId: ItemId): boolean {
    return this._menu.includes(itemId);
  }

  offers(itemId: ItemId, variantId: VariantId): boolean {
    return this._menu.offers(itemId, variantId);
  }

  ofDish(itemId: ItemId): DishAvailability {
    return this._availability.ofDish(itemId);
  }

  private setTo(menu: Menu): LiveMenu {
    return new LiveMenu(menu, this._availability.onMenu(menu));
  }

  private available(availability: MenuAvailability): LiveMenu {
    return new LiveMenu(this._menu, availability);
  }
}
