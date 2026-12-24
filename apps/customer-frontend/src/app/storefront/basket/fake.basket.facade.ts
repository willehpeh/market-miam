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
  private readonly droppedALine = signal(false);
  readonly withdrawn = this.droppedALine.asReadonly();
  private readonly tookAwayTheBasket = signal(false);
  readonly emptied = this.tookAwayTheBasket.asReadonly();
  private readonly named = signal('');
  readonly customerName = this.named.asReadonly();

  constructor(menu: ItemViewModel[] = []) {
    this.menu = signal(menu);
  }

  add(line: BasketLine): void {
    this.droppedALine.set(false);
    this.added.update((lines) => {
      const inBasket = lines.find((each) => sameLine(each, line));
      return inBasket
        ? lines.map((each) => (each === inBasket ? { ...inBasket, quantity: inBasket.quantity + line.quantity } : each))
        : [...lines, line];
    });
  }

  change(line: BasketLine): void {
    this.droppedALine.set(false);
    this.added.update((lines) =>
      lines.map((each) => (sameLine(each, line) ? line : each)).filter((each) => each.quantity > 0),
    );
  }

  nameCustomer(name: string): void {
    this.named.set(name);
  }

  ordered(): void {
    this.droppedALine.set(false);
    this.tookAwayTheBasket.set(false);
    this.added.set([]);
  }

  menuChangesTo(menu: ItemViewModel[]): void {
    this.menu.set(menu);
    if (!this.basket().offersEveryLine()) {
      this.added.set(this.basket().offered());
      this.droppedALine.set(true);
    }
  }

  ordersStop(): void {
    this.droppedALine.set(false);
    this.tookAwayTheBasket.set(this.added().length > 0);
    this.added.set([]);
  }
}

export function basketFor(storefront: StorefrontViewModel | null): FakeBasketFacade {
  return new FakeBasketFacade(featuredMarket(storefront)?.items ?? []);
}
