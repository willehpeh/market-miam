import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { HttpOrders } from './http.orders';
import { Orders } from './order';
import { OrderEffects } from './order.effects';
import { OrderFacade } from './order.facade';
import { orderFeature } from './order.state';
import { StoreOrderFacade } from './store.order.facade';

export function provideOrder(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: Orders, useClass: HttpOrders },
    provideState(orderFeature),
    provideEffects(OrderEffects),
    { provide: OrderFacade, useClass: StoreOrderFacade },
  ]);
}
