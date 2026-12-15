import { timer } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeEventDestinations } from '../../testing/fake-event-destinations';
import { EventDestinationId } from './event-destinations';
import { SubscribesToPaymentEvents } from './subscribes-to-payment-events';

const DESTINATION = new EventDestinationId('ed_test_payments');

describe('SubscribesToPaymentEvents', () => {
  let destinations: FakeEventDestinations;
  let subscribes: SubscribesToPaymentEvents;

  beforeEach(() => {
    destinations = new FakeEventDestinations();
    subscribes = new SubscribesToPaymentEvents(destinations, DESTINATION, () => timer(0));
  });

  afterEach(() => {
    subscribes.onApplicationShutdown();
  });

  it('sets the payments destination’s events at boot', async () => {
    subscribes.onApplicationBootstrap();

    await vi.waitFor(() => expect(destinations.enabledEventsOf(DESTINATION)).toEqual(['v1.checkout.session.completed', 'v1.payment_intent.succeeded']));
  });

  it('sets them once Stripe answers again, after it couldn’t be reached', async () => {
    destinations.goUnreachable();
    subscribes.onApplicationBootstrap();
    await vi.waitFor(() => expect(destinations.attempts()).toBeGreaterThan(0));

    destinations.comeBack();

    await vi.waitFor(() => expect(destinations.enabledEventsOf(DESTINATION)).toEqual(['v1.checkout.session.completed', 'v1.payment_intent.succeeded']));
  });
});
