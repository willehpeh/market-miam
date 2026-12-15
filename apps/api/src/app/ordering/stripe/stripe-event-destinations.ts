import { EventDestinationId, EventDestinations } from './event-destinations';
import { StripeApi } from './stripe-api';

export class StripeEventDestinations implements EventDestinations {
  constructor(private readonly stripe: StripeApi) {}

  async setEvents(destination: EventDestinationId, types: string[]): Promise<void> {
    await this.stripe.post(`v2/core/event_destinations/${destination.value()}`, {
      body: { enabled_events: types },
      idempotencyKey: `${destination.value()}:${types.join(',')}`,
    });
  }
}
