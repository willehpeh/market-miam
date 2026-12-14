import { VatRate } from '@market-miam/shared-kernel';
import { BasketLine } from './basket-line';
import { Choice } from './choice';
import { OrderLine } from './order-line';

export class Offering {
  constructor(
    private readonly choice: Choice,
    private readonly name: string,
    private readonly variant: string | undefined,
    private readonly unitPrice: number,
    private readonly vatRate: VatRate | undefined,
  ) {}

  isFor(line: BasketLine): boolean {
    return line.isOf(this.choice);
  }

  lineFor(line: BasketLine): OrderLine {
    return new OrderLine(line, this.name, this.variant, this.unitPrice, this.vatRate);
  }
}
