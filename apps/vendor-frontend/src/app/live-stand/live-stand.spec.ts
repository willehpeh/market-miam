import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideStore, Store } from '@ngrx/store';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { provideMarketDays } from '../market-days/market-day.providers';
import { MarketDayFacade } from '../market-days/market-day.facade';
import { testMarketDayView } from '../market-days/test-market-day-view.builder';
import { provideOrders } from '../orders/orders.providers';
import { OrdersFacade } from '../orders/orders.facade';
import { OrderChanges } from '../orders/order-changes';
import { FakeOrderChanges } from '../orders/fake.order-changes';
import { OrderSound } from '../orders/order-sound';
import { FakeOrderSound } from '../orders/fake.order-sound';
import { LoadPaymentAccountSuccess, paymentAccountFeature } from '../payment-account/payment-account.state';
import { provideNotifications } from '../core/notifications/notifications.providers';
import { provideState } from '@ngrx/store';
import { provideLiveStand } from './live-stand.providers';
import { CodeSound } from '../orders/code-sound';
import { FakeCodeSound } from '../orders/fake.code-sound';

const DAY = '/api/market-days/market-1/2026-08-15';
const UPCOMING = '/api/market-days/upcoming';
const TODAYS_ORDERS = '/api/orders/today?market=market-1';
const PAUSE = '/api/orders/today/market-1/pause';

describe('The live stand, over HTTP', () => {
  let marketDays: MarketDayFacade;
  let orders: OrdersFacade;
  let api: HttpTestingController;

  const dayAnswered = (overrides: Parameters<typeof testMarketDayView>[0]) => {
    const { itemIds: _itemIds, ...day } = testMarketDayView(overrides);
    api.expectOne(DAY).flush({ ...day, items: [] });
  };

  const daysAnswered = (overrides: Parameters<typeof testMarketDayView>[0]) => {
    const { itemIds: _itemIds, ...day } = testMarketDayView(overrides);
    api.expectOne(UPCOMING).flush({ marketDays: [{ ...day, items: [] }] });
  };

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideStore(),
        provideRouter([]),
        provideState(paymentAccountFeature),
        provideMarketDays(),
        provideOrders(),
        { provide: OrderChanges, useValue: new FakeOrderChanges() },
        { provide: OrderSound, useValue: new FakeOrderSound() },
        { provide: CodeSound, useValue: new FakeCodeSound() },
        provideNotifications(),
        provideLiveStand(),
        provideHttpClientTesting(),
      ],
    });
    marketDays = TestBed.inject(MarketDayFacade);
    orders = TestBed.inject(OrdersFacade);
    api = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads the pause of online orders once today’s day has loaded', () => {
    marketDays.loadDay('market-1', '2026-08-15');

    dayAnswered({ phase: 'trading' });

    api.expectOne(PAUSE).flush({ kind: 'until-resumed', since: '2026-08-15T09:00:00.000Z' });
    expect(orders.onlineOrdersPause('market-1')()).toEqual({ kind: 'until-resumed', since: '2026-08-15T09:00:00.000Z' });
  });

  it('reads no pause for a day that is not today', () => {
    marketDays.loadDay('market-1', '2026-08-15');

    dayAnswered({ phase: 'future' });

    api.expectNone(PAUSE);
  });

  it('reads the pause again once the day’s phase turns over', () => {
    marketDays.loadDay('market-1', '2026-08-15');
    dayAnswered({ phase: 'due', nextPhaseInMs: 60_000 });
    api.expectOne(PAUSE).flush({ kind: 'none' });

    vi.advanceTimersByTime(60_000);
    dayAnswered({ phase: 'trading' });

    api.expectOne(PAUSE).flush({ kind: 'until-resumed', since: '2026-08-15T09:00:00.000Z' });
    expect(orders.onlineOrdersPause('market-1')()).toEqual({ kind: 'until-resumed', since: '2026-08-15T09:00:00.000Z' });
  });
  it('starts reading a market’s orders as it opens, for a vendor who stayed on the dashboard', () => {
    TestBed.inject(Store).dispatch(
      LoadPaymentAccountSuccess({ account: { canTakePayments: true, registration: 'confirmed', awaitingDetails: false, publishableKey: 'pk_test_served' } }),
    );
    marketDays.load();
    daysAnswered({ phase: 'due', nextPhaseInMs: 60_000 });
    api.expectNone(TODAYS_ORDERS);

    vi.advanceTimersByTime(60_000);
    daysAnswered({ phase: 'trading' });

    expect(api.match(TODAYS_ORDERS)).toHaveLength(1);
  });
});
