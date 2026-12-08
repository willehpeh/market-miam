import { VatRate } from '@market-miam/shared-kernel';
import { VatRatesSet } from './events';
import { ItemId } from './item';

export class VatRates {
  private constructor(private readonly usual: VatRate, private readonly dishes: Map<string, VatRate>) {}

  static fromBasisPoints(usualVatBasisPoints: number, dishVatBasisPoints: Record<string, number>): VatRates {
    return new VatRates(
      VatRate.fromBasisPoints(usualVatBasisPoints),
      new Map(Object.entries(dishVatBasisPoints).map(([itemId, points]) => [itemId, VatRate.fromBasisPoints(points)])),
    );
  }

  itemIds(): ItemId[] {
    return [...this.dishes.keys()].map(itemId => new ItemId(itemId));
  }

  without(itemId: ItemId): VatRates {
    return new VatRates(this.usual, new Map([...this.dishes].filter(([dish]) => dish !== itemId.value())));
  }

  equals(other: VatRates): boolean {
    return this.usual.basisPoints() === other.usual.basisPoints()
      && this.dishes.size === other.dishes.size
      && [...this.dishes].every(([itemId, rate]) => other.dishes.get(itemId)?.basisPoints() === rate.basisPoints());
  }

  value(): VatRatesSet['payload'] {
    return {
      usualVatBasisPoints: this.usual.basisPoints(),
      dishVatBasisPoints: Object.fromEntries([...this.dishes].map(([itemId, rate]) => [itemId, rate.basisPoints()])),
    };
  }
}
