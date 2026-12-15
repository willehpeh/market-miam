import { EventDestinationId } from './event-destination-id';
import { eventDestinationsContract } from '../../testing/event-destinations.contract';
import { FakeEventDestinations } from './fake-event-destinations';

eventDestinationsContract('FakeEventDestinations', () => {
  const destinations = new FakeEventDestinations();
  return {
    destinations,
    destination: new EventDestinationId('ed_test_payments'),
    enabledEventsOf: async (destination) => destinations.enabledEventsOf(destination),
  };
});
