import { VatRate } from '@market-miam/shared-kernel';
import { BasketLine } from './basket-line';
import { BasketRefusedError } from './basket-refused.error';
import { OrderLine } from './order-line';

export type OfferedVariant = { id: string; name: string; unitPrice: number };

export interface DishPricing {
  offers(line: BasketLine): boolean;
  lineFor(line: BasketLine, name: string, vatRate: VatRate | undefined): OrderLine;
}

export class FlatPricing implements DishPricing {
  constructor(private readonly unitPrice: number) {}

  offers(line: BasketLine): boolean {
    return line.variantId() === undefined;
  }

  lineFor(line: BasketLine, name: string, vatRate: VatRate | undefined): OrderLine {
    if (!this.offers(line)) {
      throw new BasketRefusedError('sold-out');
    }
    return new OrderLine(line, name, undefined, this.unitPrice, vatRate);
  }
}

export class VariantPricing implements DishPricing {
  private readonly variants: Map<string, OfferedVariant>;

  constructor(variants: OfferedVariant[]) {
    this.variants = new Map(variants.map(variant => [variant.id, variant]));
  }

  offers(line: BasketLine): boolean {
    return this.variantFor(line) !== undefined;
  }

  lineFor(line: BasketLine, name: string, vatRate: VatRate | undefined): OrderLine {
    const variant = this.variantFor(line);
    if (variant === undefined) {
      throw new BasketRefusedError('sold-out');
    }
    return new OrderLine(line, name, variant.name, variant.unitPrice, vatRate);
  }

  private variantFor(line: BasketLine): OfferedVariant | undefined {
    const variantId = line.variantId();
    return variantId === undefined ? undefined : this.variants.get(variantId.value());
  }
}
