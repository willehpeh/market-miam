import { VatRate } from '@market-miam/shared-kernel';
import { BasketLine, BasketLineSnapshot } from './basket-line';

export type OrderLineSnapshot = BasketLineSnapshot & {
  name: string;
  unitPrice: number;
  vatBasisPoints?: number;
};

export class OrderLine {
  constructor(
    private readonly line: BasketLine,
    private readonly name: string,
    private readonly unitPrice: number,
    private readonly vatRate: VatRate | undefined,
  ) {}

  static from({ name, unitPrice, vatBasisPoints, ...line }: OrderLineSnapshot): OrderLine {
    return new OrderLine(
      BasketLine.from(line),
      name,
      unitPrice,
      vatBasisPoints === undefined ? undefined : VatRate.fromBasisPoints(vatBasisPoints),
    );
  }

  total(): number {
    return this.line.costAt(this.unitPrice);
  }

  basketLine(): BasketLine {
    return this.line;
  }

  snapshot(): OrderLineSnapshot {
    return {
      ...this.line.snapshot(),
      name: this.name,
      unitPrice: this.unitPrice,
      ...(this.vatRate === undefined ? {} : { vatBasisPoints: this.vatRate.basisPoints() }),
    };
  }
}
