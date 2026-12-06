import { TestBed } from '@angular/core/testing';
import { provideStore } from '@ngrx/store';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ordersContract } from './orders.contract';
import { OrdersFacade } from './orders.facade';
import { provideOrders } from './orders.providers';

ordersContract('the store', () => {
  TestBed.configureTestingModule({ providers: [provideStore(), provideOrders(), provideHttpClientTesting()] });
  const orders = TestBed.inject(OrdersFacade);
  const api = TestBed.inject(HttpTestingController);
  return {
    orders,
    loadAnswered: (marketId, answer) => {
      orders.load(marketId);
      api.expectOne(`/api/orders/today?market=${marketId}`).flush(answer);
    },
    loadFailed: (marketId) => {
      orders.load(marketId);
      api.expectOne(`/api/orders/today?market=${marketId}`).flush(null, { status: 500, statusText: 'Server Error' });
    },
  };
});

describe('Today’s orders, read over HTTP', () => {
  it('lets a slow read land though it is asked for again meanwhile', () => {
    TestBed.configureTestingModule({ providers: [provideStore(), provideOrders(), provideHttpClientTesting()] });
    const orders = TestBed.inject(OrdersFacade);
    const api = TestBed.inject(HttpTestingController);
    const bourguignon = { number: 1, lines: [{ name: 'Bourguignon', quantity: 1 }], total: 1300, receivedAt: '11:42' };
    orders.load('market-1');
    const slow = api.expectOne('/api/orders/today?market=market-1');

    orders.load('market-1');

    expect(slow.cancelled).toBe(false);
    slow.flush([bourguignon]);
    expect(orders.today()).toEqual([bourguignon]);
  });
});
