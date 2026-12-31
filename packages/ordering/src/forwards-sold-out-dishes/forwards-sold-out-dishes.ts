import { Command } from '@nestjs/cqrs';
import { Instant, LocalDate, LocalDateTime, LocalTime } from '@market-miam/common';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { ItemMarkedAsSoldOut, VariantMarkedAsSoldOut } from '@market-miam/market-days-published-language';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { DishId, SoldOut, SoldOutDish, SoldOutVariant, VariantId, VendorMarketDay } from '../order';
import { RefuseOrdersForSoldOutDish } from '../refuse-orders-for-sold-out-dish';

type Forwarded = ItemMarkedAsSoldOut | VariantMarkedAsSoldOut;

@CheckpointedProcessor('forwards-sold-out-dishes')
export class ForwardsSoldOutDishes implements Processor {
  process(event: StoredEvent<Forwarded>): Promise<Command<unknown>[]> {
    const { marketId, date } = event.payload;
    return Promise.resolve([
      new RefuseOrdersForSoldOutDish(
        VendorMarketDay.from({ vendorId: vendorIdFrom(event), marketId, date }),
        this.soldOutIn(event.payload),
        this.instantOf(event.payload),
      ),
    ]);
  }

  eventTypes(): string[] {
    return ['ItemMarkedAsSoldOut', 'VariantMarkedAsSoldOut'];
  }

  private instantOf({ soldOutAt, date, time }: Forwarded['payload']): Instant {
    return soldOutAt === undefined ? Instant.fromParis(new LocalDateTime(new LocalDate(date), new LocalTime(time))) : new Instant(soldOutAt);
  }

  private soldOutIn({ itemId, ...format }: { itemId: string; variantId?: string }): SoldOut {
    const dish = new DishId(itemId);
    return format.variantId === undefined ? new SoldOutDish(dish) : new SoldOutVariant(dish, new VariantId(format.variantId));
  }
}
