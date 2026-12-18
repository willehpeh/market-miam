import { VariantView } from './catalogue';

export interface Offering {
  itemId(): string;
  key(): string;
  name(): string;
}

export class WholeDish implements Offering {
  constructor(
    private readonly _itemId: string,
    private readonly _name: string,
  ) {}

  itemId(): string {
    return this._itemId;
  }

  key(): string {
    return this._itemId;
  }

  name(): string {
    return this._name;
  }
}

export class DishVariant implements Offering {
  constructor(
    private readonly _itemId: string,
    private readonly dishName: string,
    private readonly variant: VariantView,
  ) {}

  itemId(): string {
    return this._itemId;
  }

  key(): string {
    return `${this._itemId}/${this.variant.name}`;
  }

  name(): string {
    return `${this.dishName} · ${this.variant.name}`;
  }
}
