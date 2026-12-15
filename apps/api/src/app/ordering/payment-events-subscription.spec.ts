import { afterEach, describe, expect, it, vi } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { bootApiTestApp } from '../testing/api-test-app';
import { PAYMENTS_EVENT_DESTINATION } from '../testing/stripe-events';
import { EventDestinationId } from './stripe/event-destination-id';
import { FakeEventDestinations } from './stripe/fake-event-destinations';

describe('Subscribing to payment events at boot', () => {
  let app: INestApplication;

  afterEach(async () => {
    await app.close();
  });

  it('sets the payments destination’s events to exactly the types the payments webhook takes', async () => {
    const eventDestinations = new FakeEventDestinations();

    app = await bootApiTestApp({ eventDestinations });

    await vi.waitFor(() =>
      expect(eventDestinations.enabledEventsOf(new EventDestinationId(PAYMENTS_EVENT_DESTINATION))).toEqual([
        'v1.checkout.session.completed',
        'v1.payment_intent.succeeded',
        'v1.payment_intent.canceled',
        'v1.refund.created',
        'v1.refund.updated',
        'v1.refund.failed',
        'v1.charge.dispute.funds_withdrawn',
        'v1.charge.dispute.closed',
      ]),
    );
  });
});
