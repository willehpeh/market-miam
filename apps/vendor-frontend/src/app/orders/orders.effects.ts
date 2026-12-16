import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { catchError, distinctUntilChanged, EMPTY, exhaustMap, filter, groupBy, map, merge, mergeMap, of, switchMap, takeUntil, timer } from 'rxjs';
import { Orders } from './orders';
import { OrderChanges } from './order-changes';
import { AcceptOrder, TakeBackAnswer, LoadTodaysOrders, LoadTodaysOrdersFailure, LoadTodaysOrdersSuccess, selectMarketsOpenForOrders } from './orders.state';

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

  sendAccept$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(AcceptOrder),
        mergeMap(({ marketId, orderId }) =>
          timer(5000).pipe(
            takeUntil(this.actions$.pipe(ofType(TakeBackAnswer), filter((takenBack) => takenBack.marketId === marketId && takenBack.orderId === orderId))),
            switchMap(() => this.orders.accept(marketId, orderId)),
          ),
        ),
      ),
    { dispatch: false },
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
