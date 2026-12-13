import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { VendorErased, VendorLegalIdentityProvided } from '../vendor/events';
import { StorefrontInformationEdited } from '../storefront/events';
import { BusinessIdentityViewStore } from './business-identity-view.store';
import { Fingerprint } from './fingerprint';

@CheckpointedProjection('business-identity-view')
export class BusinessIdentityViewProjection implements Projection {

  private readonly handlers = new EventHandlers<VendorLegalIdentityProvided | StorefrontInformationEdited | VendorErased>({
    VendorLegalIdentityProvided: e => this.handleProvided(e),
    StorefrontInformationEdited: e => this.handleEdited(e),
    VendorErased: e => this.store.remove(vendorIdFrom(e)),
  });

  constructor(private readonly store: BusinessIdentityViewStore) {}

  eventTypes(): string[] {
    return this.handlers.eventTypes();
  }

  handle(event: StoredEvent): Promise<void> {
    return this.handlers.handle(event);
  }

  reset(): Promise<void> {
    return this.store.clear();
  }

  private handleProvided(event: StoredEvent<VendorLegalIdentityProvided>): Promise<void> {
    const { legalName, siret, address, contactEmail, phone, providedAt } = event.payload;
    const fingerprint = new Fingerprint([legalName, siret, address, contactEmail, phone]);
    return this.store.recordIdentity(vendorIdFrom(event), fingerprint.value(), providedAt ?? null);
  }

  private handleEdited(event: StoredEvent<StorefrontInformationEdited>): Promise<void> {
    const { name, editedAt } = event.payload;
    return this.store.recordName(vendorIdFrom(event), new Fingerprint([name]).value(), editedAt ?? null);
  }
}
