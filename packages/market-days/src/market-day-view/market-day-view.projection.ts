import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import {
  ItemMarkedAsAvailable,
  ItemMarkedAsSoldOut,
  MarketDayBilanRecorded,
  MarketDayClosed,
  MarketDayMenuSet,
  MarketDayReopened,
  OnlineOrdersPaused,
  OnlineOrdersResumed,
  VariantMarkedAsAvailable,
  VariantMarkedAsSoldOut
} from '../market-day/events';
import { MarketDayViewStore } from './market-day-view.store';

type MarketDayViewEvent =
  | MarketDayMenuSet
  | ItemMarkedAsSoldOut
  | ItemMarkedAsAvailable
  | MarketDayBilanRecorded
  | MarketDayClosed
  | MarketDayReopened
  | OnlineOrdersPaused
  | OnlineOrdersResumed
  | VariantMarkedAsSoldOut
  | VariantMarkedAsAvailable;

@CheckpointedProjection('market-day-view')
export class MarketDayViewProjection implements Projection {

  private readonly handlers = new EventHandlers<MarketDayViewEvent>({
    MarketDayMenuSet: e => this.handleMenuSet(e),
    ItemMarkedAsSoldOut: e => this.store.markSoldOut(e.payload, vendorIdFrom(e)),
    ItemMarkedAsAvailable: e => this.store.markAvailable(e.payload, vendorIdFrom(e)),
    MarketDayBilanRecorded: e => this.store.recordBilan(e.payload, vendorIdFrom(e)),
    MarketDayClosed: e => this.store.close(e.payload, vendorIdFrom(e)),
    MarketDayReopened: e => this.store.reopen(e.payload, vendorIdFrom(e)),
    OnlineOrdersPaused: e => this.store.pause(e.payload, vendorIdFrom(e)),
    OnlineOrdersResumed: e => this.store.resume(e.payload, vendorIdFrom(e)),
    VariantMarkedAsSoldOut: e => this.store.markVariantSoldOut(e.payload, vendorIdFrom(e)),
    VariantMarkedAsAvailable: e => this.store.markVariantAvailable(e.payload, vendorIdFrom(e)),
  });

  constructor(private readonly store: MarketDayViewStore) {}

  eventTypes(): string[] {
    return this.handlers.eventTypes();
  }

  handle(event: StoredEvent): Promise<void> {
    return this.handlers.handle(event);
  }

  reset(): Promise<void> {
    return this.store.clear();
  }

  // The event payload is the view: catalogue detail is joined at query time, so nothing
  // here needs reshaping.
  private handleMenuSet(event: StoredEvent<MarketDayMenuSet>): Promise<void> {
    return this.store.setMenu(event.payload, vendorIdFrom(event));
  }
}
