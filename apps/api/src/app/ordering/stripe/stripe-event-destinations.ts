import { trace } from '@opentelemetry/api';
import { EventDestinationId, EventDestinations } from './event-destinations';
import { StripeApi } from './stripe-api';

const tracer = trace.getTracer('stripe-event-destinations');

export class StripeEventDestinations implements EventDestinations {
  constructor(private readonly stripe: StripeApi) {}

  async setEvents(destination: EventDestinationId, types: string[]): Promise<void> {
    const response = await this.stripe.post(`v2/core/event_destinations/${destination.value()}`, {
      body: { enabled_events: types },
      idempotencyKey: `${destination.value()}:${types.join(',')}`,
    });
    if (!response.ok) {
      const { error } = (await response.json()) as { error: { message: string } };
      tracer
        .startSpan('event destination update refused', {
          attributes: {
            'event_destination.id': destination.value(),
            'stripe.status': response.status,
            'stripe.error.message': error.message,
            'exception.slug': 'event-destination-update-refused',
          },
        })
        .end();
    }
  }
}
