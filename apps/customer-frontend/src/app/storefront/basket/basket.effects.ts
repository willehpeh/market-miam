import { inject, Injectable } from '@angular/core';
import { createEffect } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { filter, map } from 'rxjs';
import { selectTakingOrders } from '../ordering/ordering.state';
import { EmptyBasket } from './basket.state';

@Injectable()
export class BasketEffects {
  private readonly store = inject(Store);

  emptyOnceOrdersStop$ = createEffect(() =>
    this.store.select(selectTakingOrders).pipe(
      filter((takingOrders) => !takingOrders),
      map(() => EmptyBasket()),
    ),
  );
}
