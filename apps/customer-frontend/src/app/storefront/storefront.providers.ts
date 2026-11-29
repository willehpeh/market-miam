import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { HttpStorefronts } from './http.storefronts';
import { StoreStorefrontFacade } from './store.storefront.facade';
import { StorefrontEffects } from './storefront.effects';
import { StorefrontFacade } from './storefront.facade';
import { storefrontFeature } from './storefront.state';
import { Storefronts } from './storefronts';

export function provideStorefront(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: Storefronts, useClass: HttpStorefronts },
    provideState(storefrontFeature),
    provideEffects(StorefrontEffects),
    { provide: StorefrontFacade, useClass: StoreStorefrontFacade },
  ]);
}
