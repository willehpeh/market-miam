import { Euros } from '../../core/euros';

export class OrderCap {
  constructor(private readonly most: Euros) {}

  refuses(total: Euros): boolean {
    return total.isMoreThan(this.most);
  }

  label(): string {
    return this.most.label();
  }
}

export const ORDER_CAP = new OrderCap(Euros.ofCents(11999));
