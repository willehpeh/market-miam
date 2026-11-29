import { Signal } from '@angular/core';
import { StorefrontViewModel } from './storefront-view-model';

export abstract class StorefrontFacade {
  abstract readonly view: Signal<StorefrontViewModel | null>;

  abstract load(): void;
}
