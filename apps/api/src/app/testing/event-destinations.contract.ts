import { describe, expect, it } from 'vitest';
import { EventDestinationId } from '../ordering/stripe/event-destination-id';
import { EventDestinations } from '../ordering/stripe/event-destinations';

export type EventDestinationsUnderTest = {
  destinations: EventDestinations;
  destination: EventDestinationId;
  enabledEventsOf(destination: EventDestinationId): Promise<string[]>;
};

export function eventDestinationsContract(name: string, create: () => EventDestinationsUnderTest | Promise<EventDestinationsUnderTest>): void {
  describe(`EventDestinations contract: ${name}`, () => {
    it('sets a destination’s events to the types given', async () => {
      const { destinations, destination, enabledEventsOf } = await create();

      await destinations.setEvents(destination, ['v1.checkout.session.completed', 'v1.payment_intent.succeeded']);

      expect(await enabledEventsOf(destination)).toEqual(['v1.checkout.session.completed', 'v1.payment_intent.succeeded']);
    });
  });
}
