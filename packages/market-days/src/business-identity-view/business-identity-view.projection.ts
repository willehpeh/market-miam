import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { VendorLegalIdentityProvided } from '../vendor/events';
import { BusinessIdentityViewStore } from './business-identity-view.store';

@CheckpointedProjection('business-identity-view')
export class BusinessIdentityViewProjection implements Projection {

  private readonly handlers = new EventHandlers<VendorLegalIdentityProvided>({
    VendorLegalIdentityProvided: e => this.store.recordIdentity(vendorIdFrom(e), e.payload.providedAt),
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
}
