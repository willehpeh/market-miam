import { CheckpointedProjection, EventHandlers, Projection, StoredEvent } from '@market-miam/event-sourcing';
import { VendorId, vendorIdFrom } from '@market-miam/shared-kernel';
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
    PaymentAccountRegistrationStarted: e => this.store.startRegistration(new VendorId(vendorIdFrom(e))),
    PaymentAccountRegistrationFailed: e => this.store.failRegistration(new VendorId(vendorIdFrom(e))),
    PaymentAccountRegistrationConfirmed: e => this.store.confirmRegistration(new VendorId(vendorIdFrom(e))),
    PaymentAccountEnabled: e => this.store.enable(new VendorId(vendorIdFrom(e))),
    PaymentAccountDisabled: e => this.store.disable(new VendorId(vendorIdFrom(e))),
    PaymentAccountDetailsProvided: e => this.store.provideDetails(new VendorId(vendorIdFrom(e))),
    PaymentAccountDetailsAwaited: e => this.store.awaitDetails(new VendorId(vendorIdFrom(e))),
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
