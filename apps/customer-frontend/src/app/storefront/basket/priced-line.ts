import { Euros } from '../../core/euros';

export class PricedLine {
  constructor(
    readonly itemId: string,
    readonly name: string,
    readonly unitPrice: Euros,
    readonly quantity: number,
  ) {}

  price(): Euros {
    return this.unitPrice.times(this.quantity);
  }
}
