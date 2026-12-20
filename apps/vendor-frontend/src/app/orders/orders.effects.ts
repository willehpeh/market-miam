import { inject, Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { catchError, distinctUntilChanged, EMPTY, exhaustMap, filter, groupBy, ignoreElements, map, merge, mergeMap, of, switchMap, takeUntil, timer } from 'rxjs';
import { Orders } from './orders';
import { OrderChanges } from './order-changes';
import { ErrorRaised } from '../core/notifications/notifications.state';
import { AnswerRefused, AnswerTaken, AnswerUnsent, CodeAnswered, EnterCode, HandOverUnsent, HandOverWithoutCode, HoldAnswer, TakeBackAnswer, LoadTodaysOrders, LoadTodaysOrdersFailure, LoadTodaysOrdersSuccess, LoadOnlineOrdersPause, LoadOnlineOrdersPauseFailure, LoadOnlineOrdersPauseSuccess, PauseOnlineOrders, ResumeOnlineOrders, selectMarketsOpenForOrders } from './orders.state';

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

  sendHeldAnswer$ = createEffect(() =>
    this.actions$.pipe(
      ofType(HoldAnswer),
      mergeMap(({ marketId, orderId, answer }) =>
        timer(5000).pipe(
          takeUntil(this.actions$.pipe(ofType(TakeBackAnswer), filter((takenBack) => takenBack.orderId === orderId))),
          switchMap(() => this.orders.send(marketId, orderId, answer)),
          map(() => AnswerTaken({ orderId, answer })),
          catchError((error: HttpErrorResponse) =>
            of(error.status === 409 ? AnswerRefused({ orderId, refused: error.error.refused }) : AnswerUnsent({ orderId })),
          ),
        ),
      ),
    ),
  );

  handOverWithoutCode$ = createEffect(() =>
    this.actions$.pipe(
      ofType(HandOverWithoutCode),
      mergeMap(({ marketId, orderId }) =>
        this.orders.handOverWithoutCode(marketId, orderId).pipe(
          ignoreElements(),
          catchError(() => of(HandOverUnsent({ orderId }))),
        ),
      ),
    ),
  );

  enterCode$ = createEffect(() =>
    this.actions$.pipe(
      ofType(EnterCode),
      mergeMap(({ marketId, code }) =>
        this.orders.enterCode(marketId, code).pipe(
          catchError((error: HttpErrorResponse) => of({ outcome: error.status === 429 ? ('too-many' as const) : ('unsent' as const) })),
          map((answer) => CodeAnswered({ marketId, code, answer })),
        ),
      ),
    ),
  );

  readOnceCollected$ = createEffect(() =>
    this.actions$.pipe(
      ofType(CodeAnswered),
      filter(({ answer }) => answer.outcome === 'collected'),
      map(({ marketId }) => LoadTodaysOrders({ marketId })),
    ),
  );

  loadOnlineOrdersPause$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadOnlineOrdersPause),
      mergeMap(({ marketId }) =>
        this.orders.onlineOrdersPause(marketId).pipe(
          map((pause) => LoadOnlineOrdersPauseSuccess({ marketId, pause })),
          catchError(() => of(LoadOnlineOrdersPauseFailure({ marketId }))),
        ),
      ),
    ),
  );

  pauseOnlineOrders$ = createEffect(() =>
    this.actions$.pipe(
      ofType(PauseOnlineOrders),
      mergeMap(({ marketId, minutes }) =>
        this.orders.pauseOnlineOrders(marketId, minutes).pipe(
          map(() => LoadOnlineOrdersPause({ marketId })),
          catchError(() => of(ErrorRaised({ message: "La pause n'a pas été enregistrée. Veuillez réessayer." }))),
        ),
      ),
    ),
  );

  resumeOnlineOrders$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ResumeOnlineOrders),
      mergeMap(({ marketId }) =>
        this.orders.resumeOnlineOrders(marketId).pipe(
          map(() => LoadOnlineOrdersPause({ marketId })),
          catchError(() => of(ErrorRaised({ message: "La reprise n'a pas été enregistrée. Veuillez réessayer." }))),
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
