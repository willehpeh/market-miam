import { TestBed } from '@angular/core/testing';
import { provideState, provideStore, Store } from '@ngrx/store';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideOrders } from '../orders/orders.providers';
import { OrderChanges } from '../orders/order-changes';
import { FakeOrderChanges } from '../orders/fake.order-changes';
import { OrderSound } from '../orders/order-sound';
import { FakeOrderSound } from '../orders/fake.order-sound';
import { marketDayFeature } from '../market-days/store/market-day.state';
import { LoadMarketDaySuccess, LoadMarketDaysSuccess } from '../market-days/store/market-day.actions';
import { paymentAccountFeature, LoadPaymentAccountSuccess } from '../payment-account/payment-account.state';
import { testMarketDayView as day } from '../market-days/test-market-day-view.builder';
import { MarketDayView } from '../market-days/market-days';
import { ListedOrderView } from '../orders/listed-order';
import { listedOrder } from '../orders/listed-order.builder';
import { provideLiveStand } from './live-stand.providers';
import { CodeSound } from '../orders/code-sound';
import { FakeCodeSound } from '../orders/fake.code-sound';

class TodaysOrdersPolling {
  readonly changes = new FakeOrderChanges();
  private readonly store: Store;
  private readonly api: HttpTestingController;

  constructor() {
    TestBed.configureTestingModule({
      providers: [
        provideStore(),
        provideState(marketDayFeature),
        provideState(paymentAccountFeature),
        provideOrders(),
        provideLiveStand(),
        { provide: OrderChanges, useValue: this.changes },
        { provide: OrderSound, useValue: new FakeOrderSound() },
        { provide: CodeSound, useValue: new FakeCodeSound() },
        provideHttpClientTesting(),
      ],
    });
    this.store = TestBed.inject(Store);
    this.api = TestBed.inject(HttpTestingController);
  }

  takingPayments(canTakePayments: boolean): this {
    this.store.dispatch(LoadPaymentAccountSuccess({ account: { canTakePayments, registration: 'confirmed', awaitingDetails: false, publishableKey: 'pk_test_served' } }));
    return this;
  }

  onTheLiveScreen(view: MarketDayView): this {
    this.store.dispatch(LoadMarketDaySuccess({ day: view }));
    return this;
  }

  onTheDashboard(...views: MarketDayView[]): this {
    this.store.dispatch(LoadMarketDaysSuccess({ days: views }));
    return this;
  }

  listing(marketId: string, orders: ListedOrderView[]): this {
    this.api.expectOne(`/api/orders/today?market=${marketId}`).flush(orders);
    return this;
  }

  readsSinceLastAsked(marketId: string): number {
    const reads = this.api.match(`/api/orders/today?market=${marketId}`);
    reads.forEach((read) => read.flush([]));
    return reads.length;
  }
}

describe('Today’s orders, polled', () => {
  const open = day({ phase: 'trading', itemIds: ['item-1'] });

  it.each([
    ['on the live screen', (polling: TodaysOrdersPolling) => polling.onTheLiveScreen(open)],
    ['on the dashboard', (polling: TodaysOrdersPolling) => polling.onTheDashboard(open)],
  ])('reads a market open for orders at once and on every change, %s', (_, showing) => {
    const polling = showing(new TodaysOrdersPolling().takingPayments(true));
    expect(polling.readsSinceLastAsked('market-1')).toBe(1);

    polling.changes.change();

    expect(polling.readsSinceLastAsked('market-1')).toBe(1);
  });

  it('reads each of today’s markets open for orders', () => {
    const polling = new TodaysOrdersPolling()
      .takingPayments(true)
      .onTheDashboard(open, day({ marketId: 'market-2', phase: 'trading', itemIds: ['item-1'] }));

    expect([polling.readsSinceLastAsked('market-1'), polling.readsSinceLastAsked('market-2')]).toEqual([1, 1]);
  });

  it.each([
    ['before the market opens', day({ phase: 'due', itemIds: ['item-1'] }), true],
    ['once the stand is shut', day({ phase: 'trading', closed: true, itemIds: ['item-1'] }), true],
    ['past the end time', day({ phase: 'over', itemIds: ['item-1'] }), true],
    ['for a vendor who takes no orders', open, false],
  ])('reads nothing %s', (_, view, takesPayments) => {
    const polling = new TodaysOrdersPolling().takingPayments(takesPayments).onTheLiveScreen(view);

    polling.changes.change();

    expect(polling.readsSinceLastAsked('market-1')).toBe(0);
  });

  it('keeps reading a market whose list holds orders once the account stops taking payments', () => {
    const polling = new TodaysOrdersPolling().takingPayments(true).onTheLiveScreen(open).listing('market-1', [listedOrder({ state: 'paid' })]);

    polling.takingPayments(false);
    polling.changes.change();

    expect(polling.readsSinceLastAsked('market-1')).toBe(1);
  });
});
