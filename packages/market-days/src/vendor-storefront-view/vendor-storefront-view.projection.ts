import { VendorStorefrontViewStore } from './vendor-storefront-view.store';
import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { StorefrontCoverPhotoSet, StorefrontEvent, StorefrontInformationEdited } from '../storefront/events';
import { VendorErased } from '../vendor/events';

@CheckpointedProjection('vendor-storefront-view')
export class VendorStorefrontViewProjection implements Projection {

  private readonly handlers = new EventHandlers<StorefrontEvent | VendorErased>({
    StorefrontOpened: e => this.handleStorefrontOpened(e),
    StorefrontCoverPhotoSet: e => this.handleStorefrontCoverPhotoSet(e),
    StorefrontInformationEdited: e => this.handleStorefrontInformationEdited(e),
    StorefrontPublished: e => this.store.publish(vendorIdFrom(e)),
    CartePricesHidden: e => this.store.setCartePricesVisible(vendorIdFrom(e), false),
    CartePricesShown: e => this.store.setCartePricesVisible(vendorIdFrom(e), true),
    VendorErased: e => this.store.remove(vendorIdFrom(e)),
  });

  constructor(private readonly store: VendorStorefrontViewStore) {}

  eventTypes(): string[] {
    return this.handlers.eventTypes();
  }

  handle(event: StoredEvent): Promise<void> {
    return this.handlers.handle(event);
  }

  reset(): Promise<void> {
    return this.store.clear();
  }

  private async handleStorefrontOpened(event: StoredEvent): Promise<void> {
    return this.store.open(vendorIdFrom(event));
  }

  private async handleStorefrontCoverPhotoSet(event: StoredEvent<StorefrontCoverPhotoSet>): Promise<void> {
    return this.store.setCoverPhoto(vendorIdFrom(event), event.payload.imageReference);
  }

  private async handleStorefrontInformationEdited(event: StoredEvent<StorefrontInformationEdited>): Promise<void> {
    const { name, description, phone } = event.payload;
    return this.store.editInformation(vendorIdFrom(event), { name, description, phone });
  }
}
