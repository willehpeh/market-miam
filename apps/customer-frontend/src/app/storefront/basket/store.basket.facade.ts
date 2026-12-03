import { inject, Injectable, signal } from '@angular/core';
import { Store } from '@ngrx/store';
import { BasketFacade } from './basket.facade';
import { BasketLine } from './basket-line';
import { PricedLine } from './priced-line';
import { AddToBasket, basketFeature, selectBasketTotal } from './basket.state';

@Injectable()
export class StoreBasketFacade implements BasketFacade {
  private readonly store = inject(Store);
  readonly dishCount = this.store.selectSignal(basketFeature.selectDishCount);
  readonly total = this.store.selectSignal(selectBasketTotal);
  readonly lines = signal<PricedLine[]>([]).asReadonly();

  add(line: BasketLine): void {
    this.store.dispatch(AddToBasket(line));
  }
}
