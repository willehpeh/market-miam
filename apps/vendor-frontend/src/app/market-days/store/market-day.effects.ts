import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { catchError, concatMap, EMPTY, filter, map, merge, of, switchMap, tap, timer, withLatestFrom } from 'rxjs';
import { Store } from '@ngrx/store';
import { comingBackToTheApp } from '../../core/coming-back-to-the-app';
import { MarketDays } from '../market-days';
import { ErrorRaised } from '../../core/notifications/notifications.state';
import { marketDayFeature, selectMarketDays } from './market-day.state';
import {
  ChangeItemAvailability,
  ChangeItemAvailabilityFailure, ChangeAvailabilitySuccess,
  ChangeStandClosure,
  ChangeVariantAvailability,
  ChangeVariantAvailabilityFailure,
  ChangeStandClosureFailure, ChangeStandClosureSuccess, LoadMarketDay, LoadMarketDayFailure, LoadMarketDays,
  LoadMarketDaysFailure, LoadMarketDaysSuccess, LoadMarketDaySuccess,
  LoadUnratedMarketDays,
  LoadUnratedMarketDaysFailure, LoadUnratedMarketDaysSuccess,
  RecordBilan,
  RecordBilanFailure,
  RecordBilanSuccess, RefreshMarketDays, SetMarketDayMenu, SetMarketDayMenuFailure, SetMarketDayMenuSuccess
} from './market-day.actions';

const AN_HOUR_MS = 60 * 60_000;
const SECONDS_BEFORE_ASKING_AGAIN = 15;

@Injectable()
export class MarketDayEffects {
  private readonly actions$ = inject(Actions);
  private readonly marketDays = inject(MarketDays);
  private readonly router = inject(Router);
  private readonly store = inject(Store);

  loadMarketDays$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadMarketDays, RefreshMarketDays),
      switchMap(() =>
        this.marketDays.upcoming().pipe(
          map(days => LoadMarketDaysSuccess({ days })),
          catchError(() => of(LoadMarketDaysFailure())),
        ),
      ),
    ),
  );

  loadUnrated$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadUnratedMarketDays, RefreshMarketDays),
      switchMap(() =>
        this.marketDays.unrated().pipe(
          map(marketDays => LoadUnratedMarketDaysSuccess({ marketDays })),
          catchError(() => of(LoadUnratedMarketDaysFailure())),
        ),
      ),
    ),
  );

  // switchMap: one screen reads one day, and a re-ask supersedes the one before it.
  loadMarketDay$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadMarketDay),
      switchMap(({ marketId, date }) =>
        this.marketDays.day(marketId, date).pipe(
          map(day => LoadMarketDaySuccess({ day })),
          catchError((error: HttpErrorResponse) => of(LoadMarketDayFailure({ status: error.status }))),
        ),
      ),
    ),
  );

  reaskDaysAtNextPhase$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadMarketDaysSuccess),
      map(({ days }) => days.map((day) => day.nextPhaseInMs).filter((ms) => ms !== undefined)),
      switchMap((phases) => timer(Math.min(...phases, AN_HOUR_MS)).pipe(map(() => RefreshMarketDays()))),
    ),
  );

  reaskDaysAfterAFailedReask$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadMarketDaysFailure),
      withLatestFrom(this.store.select(marketDayFeature.selectFresh)),
      filter(([, daysRead]) => daysRead),
      switchMap(() => timer(SECONDS_BEFORE_ASKING_AGAIN * 1000).pipe(map(() => RefreshMarketDays()))),
    ),
  );

  reaskDaysOnComingBack$ = createEffect(() =>
    comingBackToTheApp().pipe(
      withLatestFrom(this.store.select(marketDayFeature.selectFresh)),
      filter(([, daysRead]) => daysRead),
      map(() => RefreshMarketDays()),
    ),
  );

  reaskAtNextPhase$ = createEffect(() =>
    this.actions$.pipe(
      ofType(LoadMarketDaySuccess),
      switchMap(({ day }) =>
        day.nextPhaseInMs === undefined
          ? EMPTY
          : timer(day.nextPhaseInMs).pipe(map(() => LoadMarketDay({ marketId: day.marketId, date: day.date }))),
      ),
    ),
  );

  setMenu$ = createEffect(() =>
    this.actions$.pipe(
      ofType(SetMarketDayMenu),
      switchMap(({ marketId, date, itemIds, leftOffVariantIds }) =>
        this.marketDays.setMenu(marketId, date, itemIds, leftOffVariantIds).pipe(
          map(() => SetMarketDayMenuSuccess({ marketId, date, itemIds, leftOffVariantIds })),
          catchError(() => of(SetMarketDayMenuFailure(), ErrorRaised({ message: "Le menu n'a pas été enregistré. Veuillez réessayer." }))),
        ),
      ),
    ),
  );

  // concatMap, deliberately (live-mode decision 22): the switchMap above cancels the
  // in-flight request when the next arrives — right for one whole-set save per screen,
  // silently fatal for rapid taps. Queued, each request completes before the next loads
  // the aggregate, so a single client cannot 409 itself.
  changeAvailability$ = createEffect(() =>
    merge(
      this.actions$.pipe(
        ofType(ChangeItemAvailability),
        map(({ marketId, date, itemId, soldOut }) => () =>
          this.marketDays.changeAvailability(marketId, date, itemId, soldOut).pipe(
            map(() => ChangeAvailabilitySuccess()),
            catchError(() => of(ChangeItemAvailabilityFailure({ marketId, date, itemId, soldOut }))),
          ),
        ),
      ),
      this.actions$.pipe(
        ofType(ChangeVariantAvailability),
        map(({ marketId, date, itemId, variantId, soldOut }) => () =>
          this.marketDays.changeVariantAvailability(marketId, date, itemId, variantId, soldOut).pipe(
            map(() => ChangeAvailabilitySuccess()),
            catchError(() => of(ChangeVariantAvailabilityFailure({ marketId, date, itemId, variantId, soldOut }))),
          ),
        ),
      ),
    ).pipe(concatMap((send) => send())),
  );

  // Queued like the availability pair, and for the same reason: close then reopen must
  // not race, or the day settles on whichever response happens to land last.
  changeClosure$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ChangeStandClosure),
      concatMap(({ marketId, date, closed }) =>
        this.marketDays.changeClosure(marketId, date, closed).pipe(
          map(() => ChangeStandClosureSuccess()),
          catchError(() => of(ChangeStandClosureFailure({ marketId, date, closed }))),
        ),
      ),
    ),
  );

  // switchMap like setMenu: one whole-set save per screen, and the last submit wins.
  recordBilan$ = createEffect(() =>
    this.actions$.pipe(
      ofType(RecordBilan),
      switchMap(({ marketId, date, outcomes, complete }) =>
        this.marketDays.recordBilan(marketId, date, outcomes).pipe(
          map(() => RecordBilanSuccess({ marketId, date, outcomes, complete })),
          catchError(() => of(RecordBilanFailure(), ErrorRaised({ message: "Le bilan n'a pas été enregistré. Veuillez réessayer." }))),
        ),
      ),
    ),
  );

  // The dashboard, unconditionally (decision 74): the live screen is a dead end for a
  // day already judged, and a failed bilan does not navigate at all — the answers stay
  // on screen and the interceptor surfaces the error.
  navigateAfterBilan$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(RecordBilanSuccess),
        tap(() => void this.router.navigate(['/dashboard'])),
      ),
    { dispatch: false },
  );

  // Back to the day, not to the dashboard: the card's own gate decides, so a menu saved
  // for today lands on the live screen and everything else lands where it always did. The
  // days are read after the patch above — reducers run before effects.
  navigateAfterSave$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(SetMarketDayMenuSuccess),
        withLatestFrom(this.store.select(selectMarketDays)),
        tap(([{ marketId, date }, days]) => {
          const saved = days.find(day => day.isOn(marketId, date));
          void this.router.navigate(saved?.hasLiveScreen() ? ['/dashboard/market', marketId, date, 'live'] : ['/dashboard']);
        }),
      ),
    { dispatch: false },
  );
}
