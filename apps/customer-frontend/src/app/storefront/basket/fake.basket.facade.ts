import { computed, signal, WritableSignal } from '@angular/core';
import { featuredMarket, ItemViewModel, StorefrontViewModel } from '../storefront-view-model';
import { Basket } from './basket';
import { BasketFacade } from './basket.facade';
import { BasketLine, sameLine } from './basket-line';

export class FakeBasketFacade implements BasketFacade {
  private readonly added = signal<BasketLine[]>([]);
  private readonly menu: WritableSignal<ItemViewModel[]>;
  private readonly basket = computed(() => new Basket(this.added(), this.menu()));
  readonly dishCount = computed(() => this.basket().dishCount());
  readonly total = computed(() => this.basket().total());
  readonly lines = computed(() => this.basket().lines());

  constructor(menu: ItemViewModel[] = []) {
    this.menu = signal(menu);
  }

  add(line: BasketLine): void {
    this.added.update((lines) => {
      const held = lines.find((each) => sameLine(each, line));
      return held
        ? lines.map((each) => (each === held ? { ...held, quantity: held.quantity + line.quantity } : each))
        : [...lines, line];
    });
  }

  change(line: BasketLine): void {
    this.added.update((lines) =>
      lines.map((each) => (sameLine(each, line) ? line : each)).filter((each) => each.quantity > 0),
    );
  }

  menuChangesTo(menu: ItemViewModel[]): void {
    this.menu.set(menu);
  }

  ordersStop(): void {
    this.added.set([]);
  }
}

export function basketFor(storefront: StorefrontViewModel | null): FakeBasketFacade {
  return new FakeBasketFacade(featuredMarket(storefront)?.items ?? []);
}
