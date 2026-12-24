import { afterAll, beforeAll } from 'vitest';
import { Url } from '@market-miam/common';
import { PaymentsUnreachableError } from '@market-miam/ordering';
import { eventDestinationsContract } from '../../testing/event-destinations.contract';
import { EventDestinationId } from './event-destination-id';
import { SecretKey } from './secret-key';
import { StripeApi } from './stripe-api';
import { StripeEventDestinations } from './stripe-event-destinations';

const key = process.env['STRIPE_SANDBOX_KEY'];

if (!key || !/^(sk|rk)_test_/.test(key)) {
  throw new Error('Set STRIPE_SANDBOX_KEY to a sandbox key, never a live one.');
}

const stripe = new StripeApi(new Url('https://api.stripe.com/'), new SecretKey(key), () => new PaymentsUnreachableError(), 30_000);
let destination: EventDestinationId;

beforeAll(async () => {
  const response = await stripe.post('v2/core/event_destinations', {
    body: {
      name: 'event-destinations-contract',
      type: 'webhook_endpoint',
      event_payload: 'thin',
      events_from: ['other_accounts'],
      enabled_events: ['v1.checkout.session.completed'],
      webhook_endpoint: { url: 'https://example.com/market-miam-event-destinations-contract' },
      metadata: { purpose: 'event-destinations-contract' },
    },
    idempotencyKey: crypto.randomUUID(),
  });
  destination = new EventDestinationId(((await response.json()) as { id: string }).id);
});

afterAll(async () => {
  await fetch(new URL(`v2/core/event_destinations/${destination.value()}`, 'https://api.stripe.com/'), {
    method: 'DELETE',
    headers: { authorization: new SecretKey(key).authorization(), 'stripe-version': '2026-10-28.endive' },
  });
});

eventDestinationsContract("StripeEventDestinations on Stripe's sandbox", () => ({
  destinations: new StripeEventDestinations(stripe),
  destination,
  enabledEventsOf: async (destination) => {
    const response = await stripe.get(`v2/core/event_destinations/${destination.value()}`);
    return ((await response.json()) as { enabled_events: string[] }).enabled_events;
  },
}));
