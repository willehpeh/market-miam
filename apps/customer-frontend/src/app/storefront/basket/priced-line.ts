import { Euros } from '../../core/euros';
import { BasketLine } from './basket-line';

export class PricedLine {
  constructor(
    readonly itemId: string,
    readonly name: string,
    readonly unitPrice: Euros,
    readonly quantity: number,
    readonly variant?: string,
    readonly soldOut = false,
  ) {}

  soldOutAs(soldOut: boolean): PricedLine {
    return new PricedLine(this.itemId, this.name, this.unitPrice, this.quantity, this.variant, soldOut);
  }

  key(): string {
    return `${this.itemId}/${this.variant ?? ''}`;
  }

  basketLine(): BasketLine {
    return this.changedTo(this.quantity);
  }

  changedTo(quantity: number): BasketLine {
    return { itemId: this.itemId, quantity, variant: this.variant };
  }

  price(): Euros {
    return this.unitPrice.times(this.quantity);
  }
}
