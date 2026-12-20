import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { distinctUntilChanged, EMPTY, filter, map, merge, of, switchMap, tap } from 'rxjs';
import { MarketDay } from '../market-days/market-day';
import { LoadMarketDaySuccess } from '../market-days/store/market-day.actions';
import { OrdersFacade } from '../orders/orders.facade';
import { OrderChanges } from '../orders/order-changes';
import { selectMarketsOpenForOrders } from './markets-open-for-orders';

@Injectable()
export class LiveStandEffects {
  private readonly actions$ = inject(Actions);
  private readonly store = inject(Store);
  private readonly orders = inject(OrdersFacade);
  private readonly orderChanges = inject(OrderChanges);

  readTodaysPause$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(LoadMarketDaySuccess),
        filter(({ day }) => new MarketDay(day).isToday()),
        tap(({ day }) => this.orders.loadOnlineOrdersPause(day.marketId)),
      ),
    { dispatch: false },
  );

  pollMarketsOpenForOrders$ = createEffect(
    () =>
      this.store.select(selectMarketsOpenForOrders).pipe(
        distinctUntilChanged((before, after) => before.join() === after.join()),
        switchMap((marketIds) =>
          marketIds.length ? merge(of(undefined), this.orderChanges.changes()).pipe(map(() => marketIds)) : EMPTY,
        ),
        tap((marketIds) => marketIds.forEach((marketId) => this.orders.load(marketId))),
      ),
    { dispatch: false },
  );
}
