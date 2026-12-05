import { EnvironmentProviders, inject, InjectionToken, makeEnvironmentProviders } from '@angular/core';
import { provideEffects } from '@ngrx/effects';
import { provideState, StoreConfig } from '@ngrx/store';
import { BasketEffects } from './basket.effects';
import { BasketFacade } from './basket.facade';
import { basketFeature, BasketState, initialState } from './basket.state';
import { KeptBasket } from './kept-basket';
import { SessionKeptBasket } from './session-kept-basket';
import { StoreBasketFacade } from './store.basket.facade';

const KEPT_BASKET_STATE = new InjectionToken<StoreConfig<BasketState>>('the basket kept in the tab');

export function provideBasket(): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: KEPT_BASKET_STATE,
      useFactory: (): StoreConfig<BasketState> => ({ initialState: { ...initialState, lines: inject(KeptBasket).lines() } }),
    },
    provideState(basketFeature.name, basketFeature.reducer, KEPT_BASKET_STATE),
    provideEffects(BasketEffects),
    { provide: BasketFacade, useClass: StoreBasketFacade },
    { provide: KeptBasket, useClass: SessionKeptBasket },
  ]);
}
