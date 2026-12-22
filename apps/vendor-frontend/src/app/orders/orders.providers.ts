import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { provideState } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { Orders } from './orders';
import { HttpOrders } from './http.orders';
import { ordersFeature } from './orders.state';
import { OrdersEffects } from './orders.effects';
import { OrdersFacade } from './orders.facade';
import { StoreOrdersFacade } from './store.orders.facade';
import { OrderChanges } from './order-changes';
import { TimerOrderChanges } from './timer.order-changes';
import { OrderSound } from './order-sound';
import { AudioOrderSound } from './audio.order-sound';
import { CodeSound } from './code-sound';
import { AudioCodeSound } from './audio.code-sound';

export function provideOrders(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: Orders, useClass: HttpOrders },
    provideState(ordersFeature),
    provideEffects(OrdersEffects),
    { provide: OrdersFacade, useClass: StoreOrdersFacade },
    { provide: OrderChanges, useClass: TimerOrderChanges },
    { provide: OrderSound, useClass: AudioOrderSound },
    { provide: CodeSound, useClass: AudioCodeSound },
  ]);
}
