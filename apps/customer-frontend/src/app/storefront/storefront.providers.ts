import { EnvironmentProviders, inject, makeEnvironmentProviders, provideAppInitializer } from '@angular/core';
import { provideEffects } from '@ngrx/effects';
import { provideState, Store } from '@ngrx/store';
import { PageStatus } from '../core/page-status';
import { ResponsePageStatus } from '../core/response.page-status';
import { StorefrontHost } from '../core/storefront-host';
import { HttpStorefronts } from './http.storefronts';
import { StoreStorefrontFacade } from './store.storefront.facade';
import { StorefrontEffects } from './storefront.effects';
import { StorefrontHeadEffects } from './storefront-head.effects';
import { StorefrontFacade } from './storefront.facade';
import { LoadStorefront, storefrontFeature } from './storefront.state';
import { Storefronts } from './storefronts';

export function provideStorefront(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: Storefronts, useClass: HttpStorefronts },
    { provide: PageStatus, useClass: ResponsePageStatus },
    provideState(storefrontFeature),
    provideEffects(StorefrontEffects, StorefrontHeadEffects),
    { provide: StorefrontFacade, useClass: StoreStorefrontFacade },
    provideAppInitializer(askForTheHostsStorefront),
  ]);
}

function askForTheHostsStorefront(): void {
  const subdomain = inject(StorefrontHost).subdomain;
  if (subdomain) {
    inject(Store).dispatch(LoadStorefront({ subdomain }));
  }
}
