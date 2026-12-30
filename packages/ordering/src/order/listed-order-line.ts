import { OrderLineSnapshot } from './order-line';

export class ListedOrderLine {
  readonly name: string;
  readonly quantity: number;
  readonly dishId: string;
  readonly variantId?: string;

  constructor(line: OrderLineSnapshot) {
    this.name = `${line.name}${line.variant === undefined ? '' : ` · ${line.variant}`}`;
    this.quantity = line.quantity;
    this.dishId = line.dishId;
    if (line.variantId !== undefined) {
      this.variantId = line.variantId;
    }
  }
}
