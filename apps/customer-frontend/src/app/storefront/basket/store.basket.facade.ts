import { inject, Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { BasketFacade } from './basket.facade';
import { BasketLine } from './basket-line';
import { AddToBasket, basketFeature, BasketOrdered, ChangeInBasket, NameCustomer, selectBasketLines, selectBasketTotal } from './basket.state';

@Injectable()
export class StoreBasketFacade implements BasketFacade {
  private readonly store = inject(Store);
  readonly dishCount = this.store.selectSignal(basketFeature.selectDishCount);
  readonly total = this.store.selectSignal(selectBasketTotal);
  readonly lines = this.store.selectSignal(selectBasketLines);
  readonly withdrawn = this.store.selectSignal(basketFeature.selectWithdrawn);
  readonly emptied = this.store.selectSignal(basketFeature.selectEmptied);
  readonly customerName = this.store.selectSignal(basketFeature.selectCustomerName);

  add(line: BasketLine): void {
    this.store.dispatch(AddToBasket(line));
  }

  change(line: BasketLine): void {
    this.store.dispatch(ChangeInBasket(line));
  }

  nameCustomer(name: string): void {
    this.store.dispatch(NameCustomer({ name }));
  }

  ordered(): void {
    this.store.dispatch(BasketOrdered());
  }
}
