import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { BasketFacade } from './basket.facade';
import { StoreBasketFacade } from './store.basket.facade';

export function provideBasket(): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: BasketFacade, useClass: StoreBasketFacade }]);
}
