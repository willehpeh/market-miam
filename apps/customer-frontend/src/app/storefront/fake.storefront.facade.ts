import { computed, Injectable, signal } from '@angular/core';
import { StorefrontFacade } from './storefront.facade';
import { publishedStorefront, StorefrontViewModel } from './storefront-view-model';

@Injectable()
export class FakeStorefrontFacade implements StorefrontFacade {
  private readonly current = signal<StorefrontViewModel | null>(null);
  readonly view = this.current.asReadonly();
  private readonly asked = signal(false);
  readonly awaited = this.asked.asReadonly();
  readonly published = computed(() => publishedStorefront(this.current()));

  with(storefront: StorefrontViewModel | null): void {
    this.current.set(storefront);
  }

  answerLater(): void {
    this.asked.set(true);
  }

  refreshedTo(storefront: StorefrontViewModel): void {
    this.current.set(storefront);
  }
}

export function storefrontOf(storefront: StorefrontViewModel | null): FakeStorefrontFacade {
  const fake = new FakeStorefrontFacade();
  fake.with(storefront);
  return fake;
}
