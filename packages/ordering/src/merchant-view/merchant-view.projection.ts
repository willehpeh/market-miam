import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import { PaymentAccountDisabled, PaymentAccountEnabled, PaymentAccountRegistrationStarted } from '../merchant';
import { MerchantViewStore } from './merchant-view.store';

@CheckpointedProjection('merchant-view')
export class MerchantViewProjection implements Projection {
  private readonly handlers = new EventHandlers<PaymentAccountRegistrationStarted | PaymentAccountEnabled | PaymentAccountDisabled>({
    PaymentAccountRegistrationStarted: e => this.store.start(vendorIdFrom(e)),
    PaymentAccountEnabled: e => this.store.enable(vendorIdFrom(e)),
    PaymentAccountDisabled: e => this.store.disable(vendorIdFrom(e)),
  });

  constructor(private readonly store: MerchantViewStore) {}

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
