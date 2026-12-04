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
    this.added.update((lines) => {
      const held = lines.find((each) => each.itemId === line.itemId && each.variant === line.variant);
      return held
        ? lines.map((each) => (each === held ? { ...held, quantity: held.quantity + line.quantity } : each))
        : [...lines, line];
    });
  }

  change(line: BasketLine): void {
    this.added.update((lines) =>
      lines.map((each) => (each.itemId === line.itemId ? line : each)).filter((each) => each.quantity > 0),
    );
  }

  ordersStop(): void {
    this.added.set([]);
  }
}

export function basketFor(storefront: StorefrontViewModel | null): FakeBasketFacade {
  return new FakeBasketFacade(featuredMarket(storefront)?.items ?? []);
}
