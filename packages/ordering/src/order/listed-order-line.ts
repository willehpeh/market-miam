import { OrderLineSnapshot } from './order-line';

export class ListedOrderLine {
  readonly name: string;
  readonly quantity: number;

  constructor(line: OrderLineSnapshot) {
    this.name = `${line.name}${line.variant === undefined ? '' : ` · ${line.variant}`}`;
    this.quantity = line.quantity;
  }
}
