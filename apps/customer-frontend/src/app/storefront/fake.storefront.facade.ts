import { computed, Injectable, signal } from '@angular/core';
import { StorefrontFacade } from './storefront.facade';
import { publishedStorefront, StorefrontViewModel } from './storefront-view-model';

@Injectable()
export class FakeStorefrontFacade implements StorefrontFacade {
  private readonly held = signal<StorefrontViewModel | null>(null);
  readonly view = this.held.asReadonly();
  private readonly asked = signal(false);
  readonly awaited = this.asked.asReadonly();
  readonly published = computed(() => publishedStorefront(this.held()));

  holding(storefront: StorefrontViewModel | null): void {
    this.held.set(storefront);
  }

  answerLater(): void {
    this.asked.set(true);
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
