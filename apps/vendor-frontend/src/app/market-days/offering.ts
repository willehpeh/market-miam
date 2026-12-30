import { ListedVariant } from '../catalogue/catalogue';
import { Dish } from '../catalogue/dish';
import { MarketDay } from './market-day';
import { MarketDayFacade } from './market-day.facade';

export interface Offering {
  key(): string;
  name(): string;
  choice(): { dishId: string; variantId?: string };
  isOnTheMenuOf(day: MarketDay): boolean;
  isSoldOutOn(day: MarketDay): boolean;
  markSoldOut(marketDays: MarketDayFacade, day: MarketDay): void;
  markAvailable(marketDays: MarketDayFacade, day: MarketDay): void;
}

export function offeringsOf(dish: Dish): Offering[] {
  const variants = dish.variants();
  return variants.length ? variants.map((variant) => new DishVariant(dish, variant)) : [new WholeDish(dish)];
}

class WholeDish implements Offering {
  constructor(private readonly dish: Dish) {}

  key(): string {
    return this.dish.itemId();
  }

  name(): string {
    return this.dish.name();
  }

  choice(): { dishId: string } {
    return { dishId: this.dish.itemId() };
  }

  isOnTheMenuOf(): boolean {
    return true;
  }

  isSoldOutOn(day: MarketDay): boolean {
    return day.isSoldOut(this.dish.itemId());
  }

  markSoldOut(marketDays: MarketDayFacade, day: MarketDay): void {
    marketDays.markSoldOut(day.marketId(), day.date(), this.dish.itemId());
  }

  markAvailable(marketDays: MarketDayFacade, day: MarketDay): void {
    marketDays.markAvailable(day.marketId(), day.date(), this.dish.itemId());
  }
}

class DishVariant implements Offering {
  constructor(
    private readonly dish: Dish,
    private readonly variant: ListedVariant,
  ) {}

  key(): string {
    return `${this.dish.itemId()}/${this.variantId()}`;
  }

  name(): string {
    return `${this.dish.name()} · ${this.variant.name}`;
  }

  choice(): { dishId: string; variantId: string } {
    return { dishId: this.dish.itemId(), variantId: this.variantId() };
  }

  isOnTheMenuOf(day: MarketDay): boolean {
    return day.menuChoice().offers(this.dish.itemId(), this.variantId());
  }

  isSoldOutOn(day: MarketDay): boolean {
    return day.isVariantSoldOut(this.dish.itemId(), this.variantId());
  }

  markSoldOut(marketDays: MarketDayFacade, day: MarketDay): void {
    marketDays.markVariantSoldOut(day.marketId(), day.date(), this.dish.itemId(), this.variantId());
  }

  markAvailable(marketDays: MarketDayFacade, day: MarketDay): void {
    marketDays.markVariantAvailable(day.marketId(), day.date(), this.dish.itemId(), this.variantId());
  }

  private variantId(): string {
    return this.variant.id;
  }
}
