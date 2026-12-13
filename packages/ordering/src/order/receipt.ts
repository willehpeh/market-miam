import { VatRate } from '@market-miam/shared-kernel';
import { OrderLineSnapshot } from './order-line';
import { OrderPlaced } from './events';

export type VatAtRate = { vatBasisPoints: number; ttc: number; vat: number; ht: number };

export type ReceiptVat = { kind: 'by-rate'; rates: VatAtRate[] } | { kind: 'not-applicable'; article: '293 B du CGI' };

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
  readonly vat: ReceiptVat;

  constructor({ number, placedAt, lines }: OrderPlaced['payload']) {
    this.number = number;
    this.placedAt = placedAt;
    this.lines = lines.map((line) => new ReceiptLine(line));
    this.total = this.lines.reduce((total, line) => total + line.total, 0);
    this.vat = lines.every((line) => line.vatBasisPoints === undefined)
      ? { kind: 'not-applicable', article: '293 B du CGI' }
      : { kind: 'by-rate', rates: vatByRate(lines) };
  }
}

function vatByRate(lines: OrderLineSnapshot[]): VatAtRate[] {
  const ttcByRate = new Map<number, number>();
  lines.forEach(({ vatBasisPoints, quantity, unitPrice }) => {
    if (vatBasisPoints !== undefined) {
      ttcByRate.set(vatBasisPoints, (ttcByRate.get(vatBasisPoints) ?? 0) + quantity * unitPrice);
    }
  });
  return [...ttcByRate.entries()]
    .sort(([a], [b]) => a - b)
    .map(([vatBasisPoints, ttc]) => {
      const vat = VatRate.fromBasisPoints(vatBasisPoints).includedIn(ttc);
      return { vatBasisPoints, ttc, vat, ht: ttc - vat };
    });
}
