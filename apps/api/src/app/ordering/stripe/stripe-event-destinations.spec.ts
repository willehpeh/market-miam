import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Url } from '@market-miam/common';
import { PaymentsUnreachableError } from '@market-miam/ordering';
import { FakeStripe } from '../../testing/fake-stripe';
import { EventDestinationId } from './event-destinations';
import { SecretKey } from './secret-key';
import { StripeApi } from './stripe-api';
import { StripeEventDestinations } from './stripe-event-destinations';

const DESTINATION = new EventDestinationId('ed_test_payments');

describe('StripeEventDestinations on FakeStripe', () => {
  let stripe: FakeStripe;
  let destinations: StripeEventDestinations;

  beforeEach(async () => {
    stripe = new FakeStripe();
    destinations = new StripeEventDestinations(new StripeApi(new Url(await stripe.start()), new SecretKey('sk_test_fake'), () => new PaymentsUnreachableError()));
    stripe.holdsEventDestination(DESTINATION.value());
  });

  afterEach(async () => {
    await stripe.stop();
  });

  it.each([500, 503, 429])('leaves a destination’s events unset when Stripe answers %i, for them to be set again', async (status) => {
    stripe.answerEveryCallWith(status);

    await expect(destinations.setEvents(DESTINATION, ['v1.payment_intent.succeeded'])).rejects.toThrow(PaymentsUnreachableError);
  });
});
