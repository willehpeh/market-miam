import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { VendorErased, VendorLegalIdentityProvided } from '../vendor/events';
import { VendorLegalIdentityViewStore } from './vendor-legal-identity-view.store';

// The identity's key outlives the vendor's erasure by five years (ADR 0056), so a replay
// still decrypts it. VendorErased, replayed after it, is what keeps it out of this table.
@CheckpointedProjection('vendor-legal-identity-view')
export class VendorLegalIdentityViewProjection implements Projection {

  private readonly handlers = new EventHandlers<VendorLegalIdentityProvided | VendorErased>({
    VendorLegalIdentityProvided: e => this.handleProvided(e),
    VendorErased: e => this.store.remove(vendorIdFrom(e)),
  });

  constructor(private readonly store: VendorLegalIdentityViewStore) {}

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
    const { vendorId, providedAt, ...identity } = event.payload;
    return this.store.provide(vendorIdFrom(event), identity);
  }
}
