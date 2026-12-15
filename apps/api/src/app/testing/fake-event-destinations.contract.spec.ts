import { EventDestinationId } from '../ordering/stripe/event-destinations';
import { eventDestinationsContract } from './event-destinations.contract';
import { FakeEventDestinations } from './fake-event-destinations';

eventDestinationsContract('FakeEventDestinations', () => {
  const destinations = new FakeEventDestinations();
  return {
    destinations,
    destination: new EventDestinationId('ed_test_payments'),
    enabledEventsOf: async (destination) => destinations.enabledEventsOf(destination),
  };
});
