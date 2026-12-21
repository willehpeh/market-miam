import { VatRate } from '@market-miam/shared-kernel';
import { OrderLineSnapshot } from './order-line';
import { OrderPlaced } from './events';

export class VatAtRate {
  readonly vat: number;
  readonly ht: number;

  constructor(readonly vatBasisPoints: number, readonly ttc: number) {
    this.vat = VatRate.fromBasisPoints(vatBasisPoints).includedIn(ttc);
    this.ht = ttc - this.vat;
  }
}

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

  constructor({ number, placedAt, lines }: Pick<OrderPlaced['payload'], 'number' | 'placedAt' | 'lines'>) {
    this.number = number;
    this.placedAt = placedAt;
    this.lines = lines.map((line) => new ReceiptLine(line));
    this.total = this.lines.reduce((total, line) => total + line.total, 0);
    this.vat = lines.every((line) => line.vatBasisPoints === undefined)
      ? { kind: 'not-applicable', article: '293 B du CGI' }
      : { kind: 'by-rate', rates: this.vatByRate(lines) };
  }


  private vatByRate(lines: OrderLineSnapshot[]): VatAtRate[] {
    const ttcByRate = new Map<number, number>();
    lines.forEach(({ vatBasisPoints, quantity, unitPrice }) => {
      if (vatBasisPoints !== undefined) {
        ttcByRate.set(vatBasisPoints, (ttcByRate.get(vatBasisPoints) ?? 0) + quantity * unitPrice);
      }
    });
    return [...ttcByRate.entries()]
      .sort(([a], [b]) => a - b)
      .map(([vatBasisPoints, ttc]) => new VatAtRate(vatBasisPoints, ttc));
  }
}
