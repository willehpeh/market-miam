import { VatRate } from '@market-miam/shared-kernel';
import { BasketLine } from './basket-line';
import { BasketRefusedError } from './basket-refused.error';
import { OrderLine } from './order-line';

export type OfferedVariant = { id: string; name: string; unitPrice: number };

export interface DishPricing {
  lineFor(line: BasketLine, name: string, vatRate: VatRate | undefined): OrderLine;
}

export class FlatPricing implements DishPricing {
  constructor(private readonly unitPrice: number) {}

  lineFor(line: BasketLine, name: string, vatRate: VatRate | undefined): OrderLine {
    if (line.variantId() !== undefined) {
      throw new BasketRefusedError('sold-out');
    }
    return new OrderLine(line, name, this.unitPrice, vatRate);
  }
}

export class VariantPricing implements DishPricing {
  private readonly variants: Map<string, OfferedVariant>;

  constructor(variants: OfferedVariant[]) {
    this.variants = new Map(variants.map(variant => [variant.id, variant]));
  }

  lineFor(line: BasketLine, name: string, vatRate: VatRate | undefined): OrderLine {
    const variantId = line.variantId();
    const variant = variantId === undefined ? undefined : this.variants.get(variantId.value());
    if (variant === undefined) {
      throw new BasketRefusedError('sold-out');
    }
    return new OrderLine(line, name, variant.unitPrice, vatRate, variant.name);
  }
}
