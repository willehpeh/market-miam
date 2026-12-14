import { Choice, EndingDay, Menu, NoTradingDay, Offering, ScheduledTradingDay, Stand, TradingDay, VendorMarketDay } from '../order';
import { Instant, LocalDate, LocalDateTime, LocalTime } from '@market-miam/common';
import { VatRate } from '@market-miam/shared-kernel';
import { TradingDays } from './trading-days';

type OfferedVariant = { id: string; name: string; unitPrice: number };

type OfferedDish = { name: string; unitPrice?: number; variants: OfferedVariant[]; vatRate?: VatRate };

export class InMemoryTradingDays implements TradingDays {
  private readonly stand: Omit<Stand, 'endsAt' | 'menu'> = { closed: false, opened: true, ended: false, takingOrders: true, paused: false };
  private readonly dishes = new Map<string, OfferedDish>();
  private scheduled = true;
  private endsAt?: Instant;

  offer(dishId: string, name: string, unitPrice: number, vatRate?: VatRate): void {
    this.dishes.set(dishId, { name, unitPrice, variants: [], vatRate });
  }

  offerVariants(dishId: string, name: string, variants: OfferedVariant[], vatRate?: VatRate): void {
    this.dishes.set(dishId, { name, variants, vatRate });
  }

  markVariantSoldOut(dishId: string, variantId: string): void {
    const dish = this.dishes.get(dishId);
    if (dish) {
      this.dishes.set(dishId, { ...dish, variants: dish.variants.filter(({ id }) => id !== variantId) });
    }
  }

  takeOffMenu(dishId: string): void {
    this.dishes.delete(dishId);
  }

  markSoldOut(dishId: string): void {
    this.dishes.delete(dishId);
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
      menu: new Menu([...this.dishes].flatMap(([dishId, dish]) => offeringsOf(dishId, dish))),
      endsAt: this.endsAt ?? Instant.fromParis(new LocalDateTime(new LocalDate(day.value().date), LocalTime.endOfDay())),
    });
  }
}

function offeringsOf(dishId: string, { name, unitPrice, variants, vatRate }: OfferedDish): Offering[] {
  return unitPrice === undefined
    ? variants.map(variant => new Offering(Choice.from({ dishId, variantId: variant.id }), name, variant.name, variant.unitPrice, vatRate))
    : [new Offering(Choice.from({ dishId }), name, undefined, unitPrice, vatRate)];
}
