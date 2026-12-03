import { inject, Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { StorefrontFacade } from './storefront.facade';
import { storefrontFeature } from './storefront.state';

@Injectable()
export class StoreStorefrontFacade implements StorefrontFacade {
  readonly view = inject(Store).selectSignal(storefrontFeature.selectView);
}
