import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, map, of, switchMap } from 'rxjs';
import { Orders } from './orders';
import { LoadTodaysOrders, LoadTodaysOrdersFailure, LoadTodaysOrdersSuccess } from './orders.state';

@Injectable()
export class OrdersEffects {
  private readonly actions$ = inject(Actions);
  private readonly orders = inject(Orders);

  loadTodaysOrders$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadTodaysOrders),
      switchMap(({ marketId }) =>
        this.orders.today(marketId).pipe(
          map((orders) => LoadTodaysOrdersSuccess({ orders })),
          catchError(() => of(LoadTodaysOrdersFailure())),
        ),
      ),
    ),
  );
}
