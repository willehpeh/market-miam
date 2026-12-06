import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { catchError, distinctUntilChanged, EMPTY, exhaustMap, groupBy, map, merge, mergeMap, of, switchMap } from 'rxjs';
import { Orders } from './orders';
import { OrderChanges } from './order-changes';
import { LoadTodaysOrders, LoadTodaysOrdersFailure, LoadTodaysOrdersSuccess, selectMarketsOpenForOrders } from './orders.state';

@Injectable()
export class OrdersEffects {
  private readonly actions$ = inject(Actions);
  private readonly store = inject(Store);
  private readonly orders = inject(Orders);
  private readonly orderChanges = inject(OrderChanges);

  loadTodaysOrders$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadTodaysOrders),
      groupBy(({ marketId }) => marketId),
      mergeMap((market) =>
        market.pipe(
          exhaustMap(({ marketId }) =>
            this.orders.today(marketId).pipe(
              map((orders) => LoadTodaysOrdersSuccess({ marketId, orders })),
              catchError(() => of(LoadTodaysOrdersFailure({ marketId }))),
            ),
          ),
        ),
      ),
    ),
  );

  pollMarketsOpenForOrders$ = createEffect(() =>
    this.store.select(selectMarketsOpenForOrders).pipe(
      distinctUntilChanged((before, after) => before.join() === after.join()),
      switchMap((marketIds) =>
        marketIds.length ? merge(of(undefined), this.orderChanges.changes()).pipe(map(() => marketIds)) : EMPTY,
      ),
      mergeMap((marketIds) => marketIds.map((marketId) => LoadTodaysOrders({ marketId }))),
    ),
  );
}
