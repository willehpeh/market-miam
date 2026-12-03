import { Injectable, signal } from '@angular/core';
import { StorefrontFacade } from './storefront.facade';
import { StorefrontViewModel } from './storefront-view-model';

@Injectable()
export class FakeStorefrontFacade implements StorefrontFacade {
  private readonly held = signal<StorefrontViewModel | null>(null);
  readonly view = this.held.asReadonly();

  holding(storefront: StorefrontViewModel | null): void {
    this.held.set(storefront);
  }

  refreshedTo(storefront: StorefrontViewModel): void {
    this.held.set(storefront);
  }
}

export function storefrontOf(storefront: StorefrontViewModel | null): FakeStorefrontFacade {
  const fake = new FakeStorefrontFacade();
  fake.holding(storefront);
  return fake;
}
