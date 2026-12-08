import { TestBed } from '@angular/core/testing';
import { provideState, provideStore } from '@ngrx/store';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { ordersContract } from './orders.contract';
import { OrdersFacade } from './orders.facade';
import { provideOrders } from './orders.providers';
import { listedOrder } from './listed-order.builder';
import { OrderChanges } from './order-changes';
import { FakeOrderChanges } from './fake.order-changes';
import { marketDayFeature } from '../market-days/store/market-day.state';
import { paymentAccountFeature } from '../payment-account/payment-account.state';

class TodaysOrdersOverHttp {
  readonly orders: OrdersFacade;
  private readonly api: HttpTestingController;

  constructor() {
    TestBed.configureTestingModule({
      providers: [
        provideStore(),
        provideState(marketDayFeature),
        provideState(paymentAccountFeature),
        provideOrders(),
        { provide: OrderChanges, useValue: new FakeOrderChanges() },
        provideHttpClientTesting(),
      ],
    });
    this.orders = TestBed.inject(OrdersFacade);
    this.api = TestBed.inject(HttpTestingController);
  }

  requestFor(marketId: string): TestRequest {
    return this.api.expectOne(`/api/orders/today?market=${marketId}`);
  }
}

ordersContract('the store', () => {
  const http = new TodaysOrdersOverHttp();
  return {
    orders: http.orders,
    loadAnswered: (marketId, answer) => {
      http.orders.load(marketId);
      http.requestFor(marketId).flush(answer);
    },
    loadFailed: (marketId) => {
      http.orders.load(marketId);
      http.requestFor(marketId).flush(null, { status: 500, statusText: 'Server Error' });
    },
  };
});

describe('Today’s orders, read over HTTP', () => {
  it('lets a slow read land though it is asked for again meanwhile', () => {
    const http = new TodaysOrdersOverHttp();
    http.orders.load('market-1');
    const slow = http.requestFor('market-1');

    http.orders.load('market-1');

    expect(slow.cancelled).toBe(false);
    slow.flush([listedOrder()]);
    expect(http.orders.today('market-1')()).toEqual([listedOrder()]);
  });

  it('holds each order with the name its customer gave, as the api answers it', () => {
    const http = new TodaysOrdersOverHttp();
    http.orders.load('market-1');

    http.requestFor('market-1').flush([listedOrder({ customerName: 'Marie' })]);

    expect(http.orders.today('market-1')()).toEqual([listedOrder({ customerName: 'Marie' })]);
  });
});
