import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, exhaustMap, map, of } from 'rxjs';
import { Orders } from './orders';
import { LoadTodaysOrders, LoadTodaysOrdersFailure, LoadTodaysOrdersSuccess } from './orders.state';

@Injectable()
export class OrdersEffects {
  private readonly actions$ = inject(Actions);
  private readonly orders = inject(Orders);

  loadTodaysOrders$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadTodaysOrders),
      exhaustMap(({ marketId }) =>
        this.orders.today(marketId).pipe(
          map((orders) => LoadTodaysOrdersSuccess({ marketId, orders })),
          catchError(() => of(LoadTodaysOrdersFailure({ marketId }))),
        ),
      ),
    ),
  );
}
