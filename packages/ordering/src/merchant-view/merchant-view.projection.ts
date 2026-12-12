import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { vendorIdFrom } from '@market-miam/shared-kernel';
import {
  PaymentAccountDetailsAwaited,
  PaymentAccountDetailsProvided,
  PaymentAccountDisabled,
  PaymentAccountEnabled,
  PaymentAccountRegistrationConfirmed,
  PaymentAccountRegistrationFailed,
  PaymentAccountRegistrationStarted,
} from '../merchant';
import { MerchantViewStore } from './merchant-view.store';

@CheckpointedProjection('merchant-view')
export class MerchantViewProjection implements Projection {
  private readonly handlers = new EventHandlers<
    | PaymentAccountRegistrationStarted
    | PaymentAccountRegistrationFailed
    | PaymentAccountRegistrationConfirmed
    | PaymentAccountEnabled
    | PaymentAccountDisabled
    | PaymentAccountDetailsProvided
    | PaymentAccountDetailsAwaited
  >({
    PaymentAccountRegistrationStarted: e => this.store.startRegistration(vendorIdFrom(e)),
    PaymentAccountRegistrationFailed: e => this.store.failRegistration(vendorIdFrom(e)),
    PaymentAccountRegistrationConfirmed: e => this.store.confirmRegistration(vendorIdFrom(e)),
    PaymentAccountEnabled: e => this.store.enable(vendorIdFrom(e)),
    PaymentAccountDisabled: e => this.store.disable(vendorIdFrom(e)),
    PaymentAccountDetailsProvided: e => this.store.provideDetails(vendorIdFrom(e)),
    PaymentAccountDetailsAwaited: e => this.store.awaitDetails(vendorIdFrom(e)),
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
