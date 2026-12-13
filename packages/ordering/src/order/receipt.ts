import { OrderLineSnapshot } from './order-line';
import { OrderPlaced } from './events';

export class ReceiptLine {
  readonly name: string;
  readonly variant?: string;
  readonly quantity: number;
  readonly unitPrice: number;
  readonly total: number;

  constructor({ name, variant, quantity, unitPrice }: OrderLineSnapshot) {
    this.name = name;
    this.variant = variant;
    this.quantity = quantity;
    this.unitPrice = unitPrice;
    this.total = quantity * unitPrice;
  }
}

export class Receipt {
  readonly number: number;
  readonly placedAt: string;
  readonly lines: ReceiptLine[];
  readonly total: number;

  constructor({ number, placedAt, lines }: OrderPlaced['payload']) {
    this.number = number;
    this.placedAt = placedAt;
    this.lines = lines.map((line) => new ReceiptLine(line));
    this.total = this.lines.reduce((total, line) => total + line.total, 0);
  }
}
