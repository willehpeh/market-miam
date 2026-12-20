import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { filter, tap } from 'rxjs';
import { MarketDay } from '../market-days/market-day';
import { LoadMarketDaySuccess } from '../market-days/store/market-day.actions';
import { OrdersFacade } from '../orders/orders.facade';

@Injectable()
export class LiveStandEffects {
  private readonly actions$ = inject(Actions);
  private readonly orders = inject(OrdersFacade);

  readTodaysPause$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(LoadMarketDaySuccess),
        filter(({ day }) => new MarketDay(day).isToday()),
        tap(({ day }) => this.orders.loadOnlineOrdersPause(day.marketId)),
      ),
    { dispatch: false },
  );
}
