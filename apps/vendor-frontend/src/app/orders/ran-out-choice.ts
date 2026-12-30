import { MarketDay } from '../market-days/market-day';
import { MarketDayFacade } from '../market-days/market-day.facade';
import { ListedOrderLineView } from './listed-order';

export type Choice = { dishId: string; variantId?: string };

export interface RanOutChoice {
  name(): string;
  choice(): Choice;
  markSoldOut(marketDays: MarketDayFacade, day: MarketDay): void;
}

export function ranOutChoicesAmong(lines: ListedOrderLineView[]): RanOutChoice[] {
  return lines.flatMap(({ name, dishId, variantId }) => {
    if (dishId === undefined) {
      return [];
    }
    return [variantId === undefined ? new DishRanOut(name, dishId) : new FormatRanOut(name, dishId, variantId)];
  });
}

class DishRanOut implements RanOutChoice {
  constructor(
    private readonly _name: string,
    private readonly dishId: string,
  ) {}

  name(): string {
    return this._name;
  }

  choice(): Choice {
    return { dishId: this.dishId };
  }

  markSoldOut(marketDays: MarketDayFacade, day: MarketDay): void {
    marketDays.markSoldOut(day.marketId(), day.date(), this.dishId);
  }
}

class FormatRanOut implements RanOutChoice {
  constructor(
    private readonly _name: string,
    private readonly dishId: string,
    private readonly variantId: string,
  ) {}

  name(): string {
    return this._name;
  }

  choice(): Choice {
    return { dishId: this.dishId, variantId: this.variantId };
  }

  markSoldOut(marketDays: MarketDayFacade, day: MarketDay): void {
    marketDays.markVariantSoldOut(day.marketId(), day.date(), this.dishId, this.variantId);
  }
}
