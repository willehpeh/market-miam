import { CatalogueViewStore } from './catalogue-view.store';
import { CatalogueViewVariant } from './catalogue-view';
import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { CatalogueEvent, ItemAddedToCatalogue, ItemRetired, ItemRevised, ItemPhotoChanged, ItemsReordered, VatRatesSet } from '../catalogue/events';

@CheckpointedProjection('catalogue-view')
export class CatalogueViewProjection implements Projection {

  private readonly handlers = new EventHandlers<CatalogueEvent>({
    ItemAddedToCatalogue: e => this.handleItemAdded(e),
    ItemRetired: e => this.handleItemRetired(e),
    ItemRevised: e => this.handleItemRevised(e),
    ItemPhotoChanged: e => this.handleItemPhotoChanged(e),
    ItemsReordered: e => this.handleItemsReordered(e),
    VatRatesSet: e => this.handleVatRatesSet(e),
  });

  constructor(private readonly store: CatalogueViewStore) {}

  eventTypes(): string[] {
    return this.handlers.eventTypes();
  }

  handle(event: StoredEvent): Promise<void> {
    return this.handlers.handle(event);
  }

  reset(): Promise<void> {
    return this.store.clear();
  }

  private async handleItemAdded(event: StoredEvent<ItemAddedToCatalogue>): Promise<void> {
    const payload = event.payload;
    return this.store.addItemToCatalogue({
      itemId: payload.itemId,
      name: payload.name,
      description: payload.description,
      imageReference: payload.imageReference ?? '',
      allergens: payload.allergens ?? null,
      ...(payload.variants ? { variants: identified(payload.variants) } : { price: payload.price })
    }, vendorIdFrom(event));
  }

  private handleItemRetired(event: StoredEvent<ItemRetired>): Promise<void> {
    return this.store.retireItem(event.payload.itemId, vendorIdFrom(event));
  }

  private handleItemRevised(event: StoredEvent<ItemRevised>): Promise<void> {
    const payload = event.payload;
    return this.store.reviseItem(
      payload.itemId,
      { name: payload.name, description: payload.description, price: payload.price, variants: payload.variants && identified(payload.variants), allergens: payload.allergens ?? null },
      vendorIdFrom(event),
    );
  }

  private handleItemsReordered(event: StoredEvent<ItemsReordered>): Promise<void> {
    return this.store.reorderItems(event.payload.itemIds, vendorIdFrom(event));
  }

  private handleItemPhotoChanged(event: StoredEvent<ItemPhotoChanged>): Promise<void> {
    const payload = event.payload;
    return this.store.updateItemPhoto(payload.itemId, payload.imageReference, vendorIdFrom(event));
  }

  private async handleVatRatesSet(event: StoredEvent<VatRatesSet>): Promise<void> {
    const { usualVatBasisPoints, dishVatBasisPoints } = event.payload;
    return this.store.setVatRates(usualVatBasisPoints, dishVatBasisPoints, vendorIdFrom(event));
  }
}

function identified(variants: { id?: string; name: string; description: string; price: number }[]): CatalogueViewVariant[] {
  return variants.map(variant => ({ ...variant, id: variant.id ?? variant.name }));
}
