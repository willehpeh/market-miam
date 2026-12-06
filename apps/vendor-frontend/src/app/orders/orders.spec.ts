import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideStore } from '@ngrx/store';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ordersContract } from './orders.contract';
import { OrdersFacade } from './orders.facade';

function provideOrders(): EnvironmentProviders {
  return makeEnvironmentProviders([]);
}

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
  };
});
