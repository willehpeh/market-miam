import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { MarketPricesSet } from '../calendar/events';
import { MarketPricesViewStore } from './market-prices-view.store';

@CheckpointedProjection('market-prices-view')
export class MarketPricesViewProjection implements Projection {

  private readonly handlers = new EventHandlers<MarketPricesSet>({
    MarketPricesSet: e => this.handlePricesSet(e),
  });

  constructor(private readonly store: MarketPricesViewStore) {}

  eventTypes(): string[] {
    return this.handlers.eventTypes();
  }

  handle(event: StoredEvent): Promise<void> {
    return this.handlers.handle(event);
  }

  reset(): Promise<void> {
    return this.store.clear();
  }

  private handlePricesSet(event: StoredEvent<MarketPricesSet>): Promise<void> {
    const { marketId, prices } = event.payload;
    return this.store.setPrices({ marketId, prices }, vendorIdFrom(event));
  }
}
