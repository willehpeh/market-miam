import { Injectable, signal } from '@angular/core';
import { StorefrontFacade } from './storefront.facade';
import { StorefrontViewModel } from './storefront-view-model';

@Injectable()
export class FakeStorefrontFacade implements StorefrontFacade {
  private storefront: StorefrontViewModel | null = null;
  private readonly loaded = signal<StorefrontViewModel | null>(null);
  readonly view = this.loaded.asReadonly();

  holding(storefront: StorefrontViewModel | null): void {
    this.storefront = storefront;
  }

  load(): void {
    this.loaded.set(this.storefront);
  }

  refreshedTo(storefront: StorefrontViewModel): void {
    this.storefront = storefront;
    this.loaded.set(storefront);
  }
}

export function storefrontOf(storefront: StorefrontViewModel | null): FakeStorefrontFacade {
  const fake = new FakeStorefrontFacade();
  fake.holding(storefront);
  return fake;
}
