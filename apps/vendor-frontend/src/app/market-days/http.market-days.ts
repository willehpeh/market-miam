import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable, of, switchMap } from 'rxjs';
import { ItemOutcome, MarketDays, MarketDayView, UnratedMarketDayView } from './market-days';
import { environment } from '../../environments/environment';

type SentDay = Omit<MarketDayView, 'itemIds'> & { items: { itemId: string }[] };

type UpcomingResponse = { marketDays: SentDay[] };

// The API joins the catalogue onto the menu; nothing here renders that join.
type OrderingsPause = { kind: 'timed'; until: string } | { kind: 'until-resumed' } | { kind: 'none' };

const TODAYS_PHASES = ['due', 'trading', 'over'];
const PARIS_TIME = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

const pauseOf = (pause: OrderingsPause): MarketDayView['pause'] => {
  switch (pause.kind) {
    case 'timed':
      return { until: PARIS_TIME.format(new Date(pause.until)) };
    case 'until-resumed':
      return {};
    case 'none':
      return undefined;
  }
};

const withItemIds = ({ items, ...day }: SentDay): MarketDayView => ({ ...day, itemIds: items.map(item => item.itemId) });

@Injectable()
export class HttpMarketDays implements MarketDays {
  private readonly http = inject(HttpClient);

  upcoming(): Observable<MarketDayView[]> {
    return this.http
      .get<UpcomingResponse>(`${environment.apiBaseUrl}/api/market-days/upcoming`)
      .pipe(map(({ marketDays }) => marketDays.map(withItemIds)));
  }

  // The one backward-looking read, and its own route: the upcoming list looks forward and
  // drops a day at endTime (decision 65).
  unrated(): Observable<UnratedMarketDayView[]> {
    return this.http
      .get<{ marketDays: UnratedMarketDayView[] }>(`${environment.apiBaseUrl}/api/market-days/unrated`)
      .pipe(map(({ marketDays }) => marketDays));
  }

  day(marketId: string, date: string): Observable<MarketDayView> {
    return this.http
      .get<SentDay>(`${environment.apiBaseUrl}/api/market-days/${marketId}/${date}`)
      .pipe(
        map(withItemIds),
        switchMap(day => (TODAYS_PHASES.includes(day.phase) ? this.withTodaysPause(day) : of(day))),
      );
  }

  private withTodaysPause(day: MarketDayView): Observable<MarketDayView> {
    return this.http
      .get<OrderingsPause>(`${environment.apiBaseUrl}/api/orders/today/${day.marketId}/pause`)
      .pipe(
        map(pause => ({ ...day, pause: pauseOf(pause) })),
        catchError(() => of(day)),
      );
  }

  setMenu(marketId: string, date: string, itemIds: string[]): Observable<void> {
    return this.http.put<void>(`${environment.apiBaseUrl}/api/market-days/${marketId}/${date}/menu`, { itemIds });
  }

  changeAvailability(marketId: string, date: string, itemId: string, soldOut: boolean): Observable<void> {
    return this.http.put<void>(
      `${environment.apiBaseUrl}/api/market-days/${marketId}/${date}/items/${itemId}/availability`,
      { soldOut },
    );
  }

  changeVariantAvailability(marketId: string, date: string, itemId: string, variantId: string, soldOut: boolean): Observable<void> {
    return this.http.put<void>(
      `${environment.apiBaseUrl}/api/market-days/${marketId}/${date}/items/${itemId}/variants/${encodeURIComponent(variantId)}/availability`,
      { soldOut },
    );
  }

  changeClosure(marketId: string, date: string, closed: boolean): Observable<void> {
    return this.http.put<void>(`${environment.apiBaseUrl}/api/market-days/${marketId}/${date}/closed`, { closed });
  }

  pause(marketId: string, date: string, minutes?: number): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/api/orders/today/${marketId}/pause`, { minutes });
  }

  resume(marketId: string, date: string): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/api/orders/today/${marketId}/resume`, {});
  }

  // The whole set in one body, setMenu's shape rather than the availability pair's
  // (decisions 72, 73): a bilan is bookkeeping in one sitting, not a stream of taps.
  recordBilan(marketId: string, date: string, outcomes: Record<string, ItemOutcome>): Observable<void> {
    return this.http.put<void>(`${environment.apiBaseUrl}/api/market-days/${marketId}/${date}/bilan`, { outcomes });
  }
}
