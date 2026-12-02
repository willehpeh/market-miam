import { inject, Injectable, signal } from '@angular/core';
import { Store } from '@ngrx/store';
import { Euros } from '../../core/euros';
import { BasketFacade } from './basket.facade';
import { BasketLine } from './basket-line';
import { AddToBasket, basketFeature } from './basket.state';

@Injectable()
export class StoreBasketFacade implements BasketFacade {
  private readonly store = inject(Store);
  readonly dishCount = this.store.selectSignal(basketFeature.selectDishCount);
  readonly total = signal(Euros.ofCents(0)).asReadonly();

  add(line: BasketLine): void {
    this.store.dispatch(AddToBasket(line));
  }
}
