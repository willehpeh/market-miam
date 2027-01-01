import { inject, Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { catchError, EMPTY, exhaustMap, filter, groupBy, ignoreElements, interval, map, mergeMap, of, pairwise, startWith, switchMap, takeUntil, tap, timer } from 'rxjs';
import { Orders } from './orders';
import { OrderSound } from './order-sound';
import { CodeSound } from './code-sound';
import { ErrorRaised } from '../core/notifications/notifications.state';
import { AnswerFailedToSend, AnswerRefused, AnswerTaken, CodeAnswered, DelayAnswer, EnterCode, HandOverFailedToSend, HandOverWithoutCode, LoadOnlineOrdersPause, LoadOnlineOrdersPauseFailure, LoadOnlineOrdersPauseSuccess, LoadTodaysOrders, LoadTodaysOrdersFailure, LoadTodaysOrdersSuccess, ordersFeature, PauseOnlineOrders, PauseOnlineOrdersUntilDayEnd, ResumeOnlineOrders, TakeBackAnswer } from './orders.state';

const SECONDS_BETWEEN_SOUNDS = 30;

@Injectable()
export class OrdersEffects {
  private readonly actions$ = inject(Actions);
  private readonly store = inject(Store);
  private readonly orders = inject(Orders);
  private readonly sound = inject(OrderSound);
  private readonly codeSound = inject(CodeSound);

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

  playOrderSound$ = createEffect(
    () =>
      this.store.select(ordersFeature.selectOrdersToAnswer).pipe(
        pairwise(),
        filter(([before, now]) => now.hasNewSince(before) || now.isEmpty()),
        switchMap(([, now]) => (now.isEmpty() ? EMPTY : interval(SECONDS_BETWEEN_SOUNDS * 1000).pipe(startWith(undefined)))),
        filter(() => !this.sound.isMuted()()),
        tap(() => this.sound.play()),
      ),
    { dispatch: false },
  );

  sendUnsentAnswer$ = createEffect(() =>
    this.actions$.pipe(
      ofType(DelayAnswer),
      mergeMap(({ marketId, orderId, answer }) =>
        timer(5000).pipe(
          takeUntil(this.actions$.pipe(ofType(TakeBackAnswer), filter((takenBack) => takenBack.orderId === orderId))),
          switchMap(() => this.orders.send(marketId, orderId, answer)),
          map(() => AnswerTaken({ orderId, answer })),
          catchError((error: HttpErrorResponse) =>
            of(error.status === 409 ? AnswerRefused({ orderId, refused: error.error.refused }) : AnswerFailedToSend({ orderId })),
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
          catchError(() => of(HandOverFailedToSend({ orderId }))),
        ),
      ),
    ),
  );

  enterCode$ = createEffect(() =>
    this.actions$.pipe(
      ofType(EnterCode),
      mergeMap(({ marketId, code }) =>
        this.orders.enterCode(marketId, code).pipe(
          catchError((error: HttpErrorResponse) => of({ outcome: error.status === 429 ? ('too-many' as const) : ('failed-to-send' as const) })),
          map((answer) => CodeAnswered({ marketId, code, answer })),
        ),
      ),
    ),
  );

  playCodeSound$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(CodeAnswered),
        filter(() => !this.sound.isMuted()()),
        tap(({ answer }) => (answer.outcome === 'collected' ? this.codeSound.confirm() : this.codeSound.refuse())),
      ),
    { dispatch: false },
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

  pauseOnlineOrdersUntilDayEnd$ = createEffect(() =>
    this.actions$.pipe(
      ofType(PauseOnlineOrdersUntilDayEnd),
      mergeMap(({ marketId }) =>
        this.orders.pauseOnlineOrdersUntilDayEnd(marketId).pipe(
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
}
