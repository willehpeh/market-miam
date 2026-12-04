import { computed, signal } from '@angular/core';
import { featuredMarket, ItemViewModel, StorefrontViewModel } from '../storefront-view-model';
import { Basket } from './basket';
import { BasketFacade } from './basket.facade';
import { BasketLine } from './basket-line';

export class FakeBasketFacade implements BasketFacade {
  private readonly added = signal<BasketLine[]>([]);
  private readonly basket = computed(() => new Basket(this.added(), this.menu));
  readonly dishCount = computed(() => this.basket().dishCount());
  readonly total = computed(() => this.basket().total());
  readonly lines = computed(() => this.basket().lines());

  constructor(private readonly menu: ItemViewModel[] = []) {}

  add(line: BasketLine): void {
    this.added.update((lines) =>
      lines.some((held) => held.itemId === line.itemId)
        ? lines.map((held) => (held.itemId === line.itemId ? { itemId: held.itemId, quantity: held.quantity + line.quantity } : held))
        : [...lines, line],
    );
  }

  ordersStop(): void {
    this.added.set([]);
  }
}

export function basketFor(storefront: StorefrontViewModel | null): FakeBasketFacade {
  return new FakeBasketFacade(featuredMarket(storefront)?.items ?? []);
}
