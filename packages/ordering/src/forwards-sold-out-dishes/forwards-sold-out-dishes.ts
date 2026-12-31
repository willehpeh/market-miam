import { Command } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { ItemMarkedAsSoldOut, VariantMarkedAsSoldOut } from '@market-miam/market-days-published-language';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { DishId, SoldOut, SoldOutDish, SoldOutVariant, VariantId, VendorMarketDay } from '../order';
import { RefuseOrdersForSoldOutDish } from '../refuse-orders-for-sold-out-dish';

type Forwarded = ItemMarkedAsSoldOut | VariantMarkedAsSoldOut;

const SOLD_OUT: { [Type in Forwarded['type']]: (payload: Extract<Forwarded, { type: Type }>['payload']) => SoldOut } = {
  ItemMarkedAsSoldOut: ({ itemId }) => new SoldOutDish(new DishId(itemId)),
  VariantMarkedAsSoldOut: ({ itemId, variantId }) => new SoldOutVariant(new DishId(itemId), new VariantId(variantId)),
};

@CheckpointedProcessor('forwards-sold-out-dishes')
export class ForwardsSoldOutDishes implements Processor {
  process(event: StoredEvent<Forwarded>): Promise<Command<unknown>[]> {
    const { marketId, date } = event.payload;
    return Promise.resolve([
      new RefuseOrdersForSoldOutDish(
        VendorMarketDay.from({ vendorId: vendorIdFrom(event), marketId, date }),
        this.soldOutIn(event),
        new Instant(event.payload.soldOutAt ?? new Date(event.timestamp).toISOString()),
      ),
    ]);
  }

  eventTypes(): string[] {
    return Object.keys(SOLD_OUT);
  }

  private soldOutIn(event: Forwarded): SoldOut {
    const named = SOLD_OUT[event.type] as (payload: Forwarded['payload']) => SoldOut;
    return named(event.payload);
  }
}
