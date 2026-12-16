import { OrderPlaced } from './events';
import { ListedOrderLine } from './listed-order-line';

export class OrderAtTheStall {
  readonly number: number;
  readonly lines: ListedOrderLine[];

  constructor({ number, lines }: OrderPlaced['payload']) {
    this.number = number;
    this.lines = lines.map((line) => new ListedOrderLine(line));
  }
}
