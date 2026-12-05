import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { BasketEffects } from './basket.effects';
import { BasketFacade } from './basket.facade';
import { basketFeature } from './basket.state';
import { KeptBasket } from './kept-basket';
import { SessionKeptBasket } from './session-kept-basket';
import { StoreBasketFacade } from './store.basket.facade';

export function provideBasket(): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideState(basketFeature),
    provideEffects(BasketEffects),
    { provide: BasketFacade, useClass: StoreBasketFacade },
    { provide: KeptBasket, useClass: SessionKeptBasket },
  ]);
}
