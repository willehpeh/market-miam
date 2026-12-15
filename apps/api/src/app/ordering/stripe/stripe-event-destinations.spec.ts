import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Url } from '@market-miam/common';
import { PaymentsUnreachableError } from '@market-miam/ordering';
import { FakeStripe } from '../../testing/fake-stripe';
import { registerSpanCapture } from '../../testing/span-capture';
import { EventDestinationId } from './event-destination-id';
import { SecretKey } from './secret-key';
import { StripeApi } from './stripe-api';
import { StripeEventDestinations } from './stripe-event-destinations';

const DESTINATION = new EventDestinationId('ed_test_payments');

const exporter = registerSpanCapture();

describe('StripeEventDestinations on FakeStripe', () => {
  let stripe: FakeStripe;
  let destinations: StripeEventDestinations;

  beforeEach(async () => {
    exporter.reset();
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

  it.each([
    ['naming a destination Stripe has no record of', new EventDestinationId('ed_test_unknown'), ['v1.payment_intent.succeeded'], 404, 'not_found'],
    ['naming a type Stripe doesn’t know', DESTINATION, ['v1.payment_intent.nonsense'], 400, undefined],
  ])('records on its trace, without throwing, a refusal to set events %s', async (_, destination, types, status, code) => {
    await destinations.setEvents(destination, types);

    expect(exporter.getFinishedSpans().map(({ name, attributes }) => ({ name, attributes }))).toEqual([
      {
        name: 'event destination update refused',
        attributes: {
          'event_destination.id': destination.value(),
          'stripe.status': status,
          'stripe.error.code': code,
          'stripe.error.message': expect.any(String),
          'exception.slug': 'event-destination-update-refused',
        },
      },
    ]);
  });
});
