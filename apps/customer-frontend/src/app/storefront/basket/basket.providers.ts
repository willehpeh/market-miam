import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { provideState } from '@ngrx/store';
import { BasketFacade } from './basket.facade';
import { basketFeature } from './basket.state';
import { StoreBasketFacade } from './store.basket.facade';

export function provideBasket(): EnvironmentProviders {
  return makeEnvironmentProviders([provideState(basketFeature), { provide: BasketFacade, useClass: StoreBasketFacade }]);
}
