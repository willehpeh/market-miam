import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { filter, map, tap } from 'rxjs';
import { live } from '../live-status';
import { LoadStorefrontSuccess } from '../storefront.state';
import { basketFeature, EmptyBasket } from './basket.state';
import { KeptBasket } from './kept-basket';

@Injectable()
export class BasketEffects {
  private readonly actions$ = inject(Actions);
  private readonly store = inject(Store);
  private readonly kept = inject(KeptBasket);

  emptyOnceTheMarketIsOver$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadStorefrontSuccess),
      filter(({ view }) => !live(view)),
      map(() => EmptyBasket()),
    ),
  );

  keepLines$ = createEffect(
    () => this.store.select(basketFeature.selectLines).pipe(tap((lines) => this.kept.keep(lines))),
    { dispatch: false },
  );
}
