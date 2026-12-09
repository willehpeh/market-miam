import { VatRates } from '../catalogue/catalogue';
import { Dish } from '../catalogue/dish';
import { VatRate } from './vat-rate';

export interface VatRateGroup {
  rate: VatRate;
  dishes: Dish[];
}

export class VatRatePlan {
  private constructor(private readonly defaultPoints: number, private readonly dishPoints: Record<string, number>) {}

  static of(rates: VatRates | undefined): VatRatePlan {
    return new VatRatePlan(rates?.usualVatBasisPoints ?? 550, rates?.dishVatBasisPoints ?? {});
  }

  value(): VatRates {
    return { usualVatBasisPoints: this.defaultPoints, dishVatBasisPoints: this.dishPoints };
  }

  defaultRate(): VatRate {
    return VatRate.fromBasisPoints(this.defaultPoints);
  }

  withDefault(rate: VatRate): VatRatePlan {
    const others = Object.entries(this.dishPoints).filter(([, points]) => points !== rate.basisPoints());
    return new VatRatePlan(rate.basisPoints(), Object.fromEntries(others));
  }

  withDishesAt(rate: VatRate, itemIds: string[]): VatRatePlan {
    const others = Object.entries(this.dishPoints).filter(([itemId, points]) => points !== rate.basisPoints() && !itemIds.includes(itemId));
    return new VatRatePlan(this.defaultPoints, Object.fromEntries([...others, ...itemIds.map(itemId => [itemId, rate.basisPoints()])]));
  }

  ownRateOf(itemId: string): VatRate | undefined {
    const points = this.dishPoints[itemId];
    return points === undefined ? undefined : VatRate.fromBasisPoints(points);
  }

  dishesAt(rate: VatRate): string[] {
    return Object.keys(this.dishPoints).filter(itemId => this.dishPoints[itemId] === rate.basisPoints());
  }

  uses(rate: VatRate): boolean {
    return rate.basisPoints() === this.defaultPoints || this.hasGroupAt(rate);
  }

  hasGroupAt(rate: VatRate): boolean {
    return Object.values(this.dishPoints).includes(rate.basisPoints());
  }

  groups(dishes: Dish[]): VatRateGroup[] {
    const points = [...new Set(Object.values(this.dishPoints))].sort((a, b) => a - b);
    return points.map(point => ({
      rate: VatRate.fromBasisPoints(point),
      dishes: dishes.filter(dish => this.dishPoints[dish.itemId()] === point),
    }));
  }
}
