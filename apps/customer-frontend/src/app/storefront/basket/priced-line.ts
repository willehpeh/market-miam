import { Euros } from '../../core/euros';

export class PricedLine {
  constructor(
    private readonly unitPrice: Euros,
    private readonly quantity: number,
  ) {}

  price(): Euros {
    return this.unitPrice.times(this.quantity);
  }
}
