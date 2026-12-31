import { MarketDay } from '../market-days/market-day';
import { MarketDayFacade } from '../market-days/market-day.facade';
import { Choice } from '../market-days/offering';
import { ListedOrderLineView } from './listed-order';

export interface RanOutChoice {
  choices(): Choice[];
  markSoldOut(marketDays: MarketDayFacade, day: MarketDay): void;
}

export function ranOutChoiceOf({ dishId, variantId }: ListedOrderLineView): RanOutChoice {
  if (dishId === undefined) {
    return new NoDishToName();
  }
  return variantId === undefined ? new DishRanOut(dishId) : new FormatRanOut(dishId, variantId);
}

class DishRanOut implements RanOutChoice {
  constructor(private readonly dishId: string) {}

  choices(): Choice[] {
    return [{ dishId: this.dishId }];
  }

  markSoldOut(marketDays: MarketDayFacade, day: MarketDay): void {
    marketDays.markSoldOut(day.marketId(), day.date(), this.dishId);
  }
}

class FormatRanOut implements RanOutChoice {
  constructor(
    private readonly dishId: string,
    private readonly variantId: string,
  ) {}

  choices(): Choice[] {
    return [{ dishId: this.dishId, variantId: this.variantId }];
  }

  markSoldOut(marketDays: MarketDayFacade, day: MarketDay): void {
    marketDays.markVariantSoldOut(day.marketId(), day.date(), this.dishId, this.variantId);
  }
}

class NoDishToName implements RanOutChoice {
  choices(): Choice[] {
    return [];
  }

  markSoldOut(): void {
    return;
  }
}
