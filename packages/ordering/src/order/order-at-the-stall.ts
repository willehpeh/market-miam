import { OrderPlaced } from './events';
import { ListedOrderLine } from './listed-order-line';

export class OrderAtTheStall {
  readonly number: number;
  readonly lines: ListedOrderLine[];
  readonly customerName?: string;

  constructor({ number, lines, customerName }: OrderPlaced['payload']) {
    this.number = number;
    this.lines = lines.map((line) => new ListedOrderLine(line));
    this.customerName = customerName;
  }
}
