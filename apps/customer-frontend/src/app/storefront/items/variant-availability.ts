export interface VariantAvailability {
  of(variantId: string): { soldOut?: boolean };
}

export const NO_AVAILABILITY: VariantAvailability = { of: () => ({}) };

export class SoldOutVariants implements VariantAvailability {
  constructor(private readonly variantIds: string[]) {}

  of(variantId: string): { soldOut: boolean } {
    return { soldOut: this.variantIds.includes(variantId) };
  }
}
