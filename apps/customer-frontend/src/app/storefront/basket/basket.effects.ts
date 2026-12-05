import { inject, Injectable } from '@angular/core';
import { createEffect } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { filter, map, tap } from 'rxjs';
import { selectTakingOrders } from '../ordering/ordering.state';
import { basketFeature, EmptyBasket } from './basket.state';
import { KeptBasket } from './kept-basket';

@Injectable()
export class BasketEffects {
  private readonly store = inject(Store);
  private readonly kept = inject(KeptBasket);

  emptyOnceOrdersStop$ = createEffect(() =>
    this.store.select(selectTakingOrders).pipe(
      filter((takingOrders) => !takingOrders),
      map(() => EmptyBasket()),
    ),
  );

  keepLines$ = createEffect(
    () => this.store.select(basketFeature.selectLines).pipe(tap((lines) => this.kept.keep(lines))),
    { dispatch: false },
  );
}
