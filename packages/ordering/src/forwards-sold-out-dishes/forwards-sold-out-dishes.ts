import { Command } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { CheckpointedProcessor, Processor, StoredEvent } from '@market-miam/event-sourcing';
import { ItemMarkedAsSoldOut } from '@market-miam/market-days-published-language';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { DishId, SoldOutDish, VendorMarketDay } from '../order';
import { RefuseOrdersForSoldOutDish } from '../refuse-orders-for-sold-out-dish';

@CheckpointedProcessor('forwards-sold-out-dishes')
export class ForwardsSoldOutDishes implements Processor {
  process(event: StoredEvent<ItemMarkedAsSoldOut>): Promise<Command<unknown>[]> {
    const { marketId, date, itemId } = event.payload;
    return Promise.resolve([
      new RefuseOrdersForSoldOutDish(
        VendorMarketDay.from({ vendorId: vendorIdFrom(event), marketId, date }),
        new SoldOutDish(new DishId(itemId)),
        new Instant(new Date(event.timestamp).toISOString()),
      ),
    ]);
  }

  eventTypes(): string[] {
    return ['ItemMarkedAsSoldOut'];
  }
}
