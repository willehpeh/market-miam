import { Signal } from '@angular/core';
import { PublishedStorefrontViewModel, StorefrontViewModel } from './storefront-view-model';

export abstract class StorefrontFacade {
  abstract readonly view: Signal<StorefrontViewModel | null>;
  abstract readonly published: Signal<PublishedStorefrontViewModel | null>;
}
