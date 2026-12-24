import { inject, Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { StorefrontFacade } from './storefront.facade';
import { storefrontFeature } from './storefront.state';

@Injectable()
export class StoreStorefrontFacade implements StorefrontFacade {
  private readonly store = inject(Store);
  readonly view = this.store.selectSignal(storefrontFeature.selectView);
  readonly awaited = this.store.selectSignal(storefrontFeature.selectAwaited);
  readonly published = this.store.selectSignal(storefrontFeature.selectPublished);
}
