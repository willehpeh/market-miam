import { Choice, EndingDay, PausableDay, Menu, NoTradingDay, Offering, ScheduledTradingDay, Stand, TradingDay, VatStandings, VendorMarketDay } from '../order';
import { Instant, LocalDate, LocalDateTime, LocalTime } from '@market-miam/common';
import { VatRate } from '@market-miam/shared-kernel';
import { TradingDays } from './trading-days';

type OfferedVariant = { id: string; name: string; unitPrice: number };

class OfferedDish {
  constructor(
    private readonly name: string,
    private readonly unitPrice: number | undefined,
    private readonly variants: OfferedVariant[],
    private readonly vatRate?: VatRate,
  ) {}

  withoutVariant(variantId: string): OfferedDish {
    return new OfferedDish(this.name, this.unitPrice, this.variants.filter(({ id }) => id !== variantId), this.vatRate);
  }

  offeringsAs(dishId: string): Offering[] {
    return this.unitPrice === undefined
      ? this.variants.map(variant => new Offering(Choice.from({ dishId, variantId: variant.id }), this.name, variant.name, variant.unitPrice, this.vatRate))
      : [new Offering(Choice.from({ dishId }), this.name, undefined, this.unitPrice, this.vatRate)];
  }
}

export class InMemoryTradingDays implements TradingDays {
  private readonly stand: Omit<Stand, 'opensAt' | 'endsAt' | 'menu' | 'vatStanding'> = { today: true, closed: false, opened: true, ended: false };
  private readonly dishes = new Map<string, OfferedDish>();
  private scheduled = true;
  private vatRegime: string | undefined = 'assujetti';
  private usualVatRateSet = true;
  private endsAt?: Instant;
  private opensAt?: Instant;

  offer(dishId: string, name: string, unitPrice: number, vatRate?: VatRate): void {
    this.dishes.set(dishId, new OfferedDish(name, unitPrice, [], vatRate));
  }

  offerVariants(dishId: string, name: string, variants: OfferedVariant[], vatRate?: VatRate): void {
    this.dishes.set(dishId, new OfferedDish(name, undefined, variants, vatRate));
  }

  markVariantSoldOut(dishId: string, variantId: string): void {
    const dish = this.dishes.get(dishId);
    if (dish) {
      this.dishes.set(dishId, dish.withoutVariant(variantId));
    }
  }

  takeOffMenu(dishId: string): void {
    this.dishes.delete(dishId);
  }

  markSoldOut(dishId: string): void {
    this.dishes.delete(dishId);
  }

  onAnotherDay(): void {
    this.stand.today = false;
  }

  close(): void {
    this.stand.closed = true;
  }

  endAt(instant: string): void {
    this.endsAt = new Instant(instant);
  }

  end(): void {
    this.stand.ended = true;
  }

  beforeOpening(): void {
    this.stand.opened = false;
  }

  openAt(instant: string): void {
    this.opensAt = new Instant(instant);
    this.stand.opened = false;
  }

  withoutVatRegime(): void {
    this.vatRegime = undefined;
  }

  underTheFranchiseEnBase(): void {
    this.vatRegime = 'franchise';
  }

  withoutUsualVatRate(): void {
    this.usualVatRateSet = false;
  }

  unschedule(): void {
    this.scheduled = false;
  }

  async on(day: VendorMarketDay): Promise<TradingDay & EndingDay & PausableDay> {
    if (!this.scheduled) {
      return new NoTradingDay();
    }
    return new ScheduledTradingDay({
      ...this.stand,
      vatStanding: VatStandings.from(this.vatRegime, this.usualVatRateSet),
      menu: new Menu([...this.dishes].flatMap(([dishId, dish]) => dish.offeringsAs(dishId))),
      opensAt: this.opensAt ?? Instant.fromParis(new LocalDateTime(new LocalDate(day.value().date), LocalTime.startOfDay())),
      endsAt: this.endsAt ?? Instant.fromParis(new LocalDateTime(new LocalDate(day.value().date), LocalTime.endOfDay())),
    });
  }
}
