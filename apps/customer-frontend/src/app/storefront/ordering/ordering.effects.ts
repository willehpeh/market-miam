import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { catchError, filter, map, of, switchMap, withLatestFrom } from 'rxjs';
import { live } from '../live-status';
import { LoadStorefrontSuccess } from '../storefront.state';
import { toViewModel } from '../storefront-view-model';
import { Ordering } from './ordering';
import { LoadOrdering, LoadOrderingFailure, LoadOrderingSuccess, orderingFeature } from './ordering.state';

@Injectable()
export class OrderingEffects {
  private readonly actions$ = inject(Actions);
  private readonly ordering = inject(Ordering);
  private readonly store = inject(Store);

  loadOrdering$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadOrdering),
      switchMap(({ subdomain }) =>
        this.ordering.canTakePayments(subdomain).pipe(
          map((canTakePayments) => LoadOrderingSuccess({ canTakePayments })),
          catchError(() => of(LoadOrderingFailure())),
        ),
      ),
    ),
  );

  loadOrderingOnceLive$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadStorefrontSuccess),
      filter(({ storefront }) => live(toViewModel(storefront))),
      withLatestFrom(this.store.select(orderingFeature.selectAsked)),
      filter(([, asked]) => !asked),
      map(([{ subdomain }]) => LoadOrdering({ subdomain })),
    ),
  );
}
