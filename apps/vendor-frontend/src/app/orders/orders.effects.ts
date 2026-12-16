import { inject, Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Action, Store } from '@ngrx/store';
import { catchError, distinctUntilChanged, EMPTY, exhaustMap, filter, groupBy, map, merge, mergeMap, Observable, of, switchMap, takeUntil, timer } from 'rxjs';
import { Orders } from './orders';
import { OrderChanges } from './order-changes';
import { AcceptOrder, AnswerRefused, AnswerTaken, AnswerUnsent, RefuseOrder, TakeBackAnswer, LoadTodaysOrders, LoadTodaysOrdersFailure, LoadTodaysOrdersSuccess, selectMarketsOpenForOrders } from './orders.state';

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

  sendAccept$ = createEffect(() =>
    this.actions$.pipe(
      ofType(AcceptOrder),
      mergeMap(({ marketId, orderId }) => this.unlessTakenBack(marketId, orderId, () => this.orders.accept(marketId, orderId))),
    ),
  );

  sendRefuse$ = createEffect(() =>
    this.actions$.pipe(
      ofType(RefuseOrder),
      mergeMap(({ marketId, orderId }) => this.unlessTakenBack(marketId, orderId, () => this.orders.refuse(marketId, orderId))),
    ),
  );

  private unlessTakenBack(marketId: string, orderId: string, send: () => Observable<void>): Observable<Action> {
    return timer(5000).pipe(
      takeUntil(this.actions$.pipe(ofType(TakeBackAnswer), filter((takenBack) => takenBack.marketId === marketId && takenBack.orderId === orderId))),
      switchMap(send),
      map(() => AnswerTaken({ marketId, orderId })),
      catchError((error: HttpErrorResponse) =>
        of(error.status === 409 ? AnswerRefused({ marketId, orderId, refused: error.error.refused }) : AnswerUnsent({ marketId, orderId })),
      ),
    );
  }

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
