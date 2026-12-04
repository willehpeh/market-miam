import { Signal } from '@angular/core';
import { PriceList } from './market-prices';
import { Feed } from '../core/feeds';

export abstract class MarketPricesFacade implements Feed {
  abstract readonly loading: Signal<boolean>;
  abstract readonly failed: Signal<boolean>;

  abstract pricesFor(marketId: string): Signal<PriceList>;
  abstract load(): void;
  abstract setPrices(marketId: string, prices: PriceList): void;
}
