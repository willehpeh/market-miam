import { EventDestinationId } from './event-destination-id';
import { EventDestinations } from './event-destinations';
import { StripeApi } from './stripe-api';
import { StripeRefusal } from './stripe-refusal';

export class StripeEventDestinations implements EventDestinations {
  constructor(private readonly stripe: StripeApi) {}

  async setEvents(destination: EventDestinationId, types: string[]): Promise<void> {
    const response = await this.stripe.post(`v2/core/event_destinations/${destination.value()}`, {
      body: { enabled_events: types },
      idempotencyKey: `${destination.value()}:${types.join(',')}`,
    });
    if (!response.ok) {
      (await StripeRefusal.readFrom(response)).recordAs('event destination update refused', 'event-destination-update-refused', {
        'event_destination.id': destination.value(),
      });
    }
  }
}
