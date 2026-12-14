import { DishOnSale, EndingDay, FlatPricing, NoTradingDay, ScheduledTradingDay, SoldOutDish, Stand, TradingDay, VariantPricing, VendorMarketDay } from '../order';
import { Instant, LocalDate, LocalDateTime, LocalTime } from '@market-miam/common';
import { VatRate } from '@market-miam/shared-kernel';
import { TradingDays } from './trading-days';

type OfferedVariant = { id: string; name: string; unitPrice: number };

export class InMemoryTradingDays implements TradingDays {
  private readonly stand: Omit<Stand, 'endsAt'> = { menu: new Map(), closed: false, opened: true, ended: false, takingOrders: true, paused: false };
  private readonly variantDishes = new Map<string, { name: string; variants: OfferedVariant[]; vatRate?: VatRate }>();
  private scheduled = true;
  private endsAt?: Instant;

  offer(dishId: string, name: string, unitPrice: number, vatRate?: VatRate): void {
    this.stand.menu.set(dishId, new DishOnSale(name, new FlatPricing(unitPrice), vatRate));
  }

  offerVariants(dishId: string, name: string, variants: OfferedVariant[], vatRate?: VatRate): void {
    this.variantDishes.set(dishId, { name, variants, vatRate });
    const unitPrices = Object.fromEntries(variants.map(variant => [variant.name, variant.unitPrice]));
    this.stand.menu.set(dishId, new DishOnSale(name, new VariantPricing(unitPrices), vatRate));
  }

  markVariantSoldOut(dishId: string, variantId: string): void {
    const dish = this.variantDishes.get(dishId);
    if (dish) {
      this.offerVariants(dishId, dish.name, dish.variants.filter(({ id }) => id !== variantId), dish.vatRate);
    }
  }

  takeOffMenu(dishId: string): void {
    this.stand.menu.delete(dishId);
  }

  markSoldOut(dishId: string): void {
    this.stand.menu.set(dishId, new SoldOutDish());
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

  stopTakingOrders(): void {
    this.stand.takingOrders = false;
  }

  pause(): void {
    this.stand.paused = true;
  }

  unschedule(): void {
    this.scheduled = false;
  }

  async on(day: VendorMarketDay): Promise<TradingDay & EndingDay> {
    if (!this.scheduled) {
      return new NoTradingDay();
    }
    return new ScheduledTradingDay({
      ...this.stand,
      menu: new Map(this.stand.menu),
      endsAt: this.endsAt ?? Instant.fromParis(new LocalDateTime(new LocalDate(day.value().date), LocalTime.endOfDay())),
    });
  }
}
