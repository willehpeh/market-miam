import { Euros } from '../../core/euros';
import { BasketLine } from './basket-line';

export class PricedLine {
  readonly itemId: string;
  readonly quantity: number;
  readonly variantId?: string;

  constructor(
    private readonly line: BasketLine,
    readonly name: string,
    readonly unitPrice: Euros,
    readonly soldOut: boolean,
  ) {
    this.itemId = line.itemId;
    this.quantity = line.quantity;
    this.variantId = line.variantId;
  }

  key(): string {
    return `${this.itemId}/${this.variantId ?? ''}`;
  }

  basketLine(): BasketLine {
    return this.line;
  }

  changedTo(quantity: number): BasketLine {
    return { ...this.line, quantity };
  }

  price(): Euros {
    return this.unitPrice.times(this.quantity);
  }
}
