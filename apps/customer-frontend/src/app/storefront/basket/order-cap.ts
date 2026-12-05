import { Euros } from '../../core/euros';

export class OrderCap {
  constructor(private readonly most: Euros) {}

  refusesAdding(price: Euros, total: Euros): boolean {
    return total.plus(price).isMoreThan(this.most);
  }

  label(): string {
    return this.most.label();
  }
}

export const ORDER_CAP = new OrderCap(Euros.ofCents(11999));
