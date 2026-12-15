import { afterEach, beforeEach } from 'vitest';
import { Url } from '@market-miam/common';
import { PaymentsUnreachableError } from '@market-miam/ordering';
import { eventDestinationsContract } from '../../testing/event-destinations.contract';
import { FakeStripe } from '../../testing/fake-stripe';
import { EventDestinationId } from './event-destination-id';
import { SecretKey } from './secret-key';
import { StripeApi } from './stripe-api';
import { StripeEventDestinations } from './stripe-event-destinations';

let stripe: FakeStripe;
let api: StripeApi;

beforeEach(async () => {
  stripe = new FakeStripe();
  api = new StripeApi(new Url(await stripe.start()), new SecretKey('sk_test_fake'), () => new PaymentsUnreachableError());
});

afterEach(async () => {
  await stripe.stop();
});

eventDestinationsContract('StripeEventDestinations on FakeStripe', () => {
  stripe.holdsEventDestination('ed_test_payments', ['v1.checkout.session.completed']);
  return {
    destinations: new StripeEventDestinations(api),
    destination: new EventDestinationId('ed_test_payments'),
    enabledEventsOf: async (destination) => {
      const response = await api.get(`v2/core/event_destinations/${destination.value()}`);
      return ((await response.json()) as { enabled_events: string[] }).enabled_events;
    },
  };
});
