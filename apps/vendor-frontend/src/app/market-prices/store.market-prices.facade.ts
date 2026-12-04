import { inject, Injectable, Signal } from '@angular/core';
import { Store } from '@ngrx/store';
import { MarketPricesFacade } from './market-prices.facade';
import { PriceList } from './market-prices';
import { LoadMarketPrices, marketPricesFeature, selectPricesFor, SetMarketPrices } from './market-prices.state';

@Injectable()
export class StoreMarketPricesFacade implements MarketPricesFacade {
  private readonly store = inject(Store);

  readonly loading = this.store.selectSignal(marketPricesFeature.selectLoading);
  readonly failed = this.store.selectSignal(marketPricesFeature.selectFailed);
  private readonly fresh = this.store.selectSignal(marketPricesFeature.selectFresh);

  pricesFor(marketId: string): Signal<PriceList> {
    return this.store.selectSignal(selectPricesFor(marketId));
  }

  // Only a stale cache refetches, as the catalogue does: a re-GET after a save would put
  // a projection that lags the response back over the patch that is already right.
  load(): void {
    if (!this.fresh()) {
      this.store.dispatch(LoadMarketPrices());
    }
  }

  setPrices(marketId: string, prices: PriceList): void {
    this.store.dispatch(SetMarketPrices({ marketId, prices }));
  }
}
