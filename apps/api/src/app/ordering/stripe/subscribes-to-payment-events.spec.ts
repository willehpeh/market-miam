import { timer } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SpanStatusCode } from '@opentelemetry/api';
import { FakeEventDestinations } from './fake-event-destinations';
import { registerSpanCapture } from '../../testing/span-capture';
import { EventDestinationId } from './event-destination-id';
import { SubscribesToPaymentEvents } from './subscribes-to-payment-events';

const DESTINATION = new EventDestinationId('ed_test_payments');

const exporter = registerSpanCapture();

describe('SubscribesToPaymentEvents', () => {
  let destinations: FakeEventDestinations;
  let subscribes: SubscribesToPaymentEvents;

  beforeEach(() => {
    exporter.reset();
    destinations = new FakeEventDestinations();
    subscribes = new SubscribesToPaymentEvents(destinations, DESTINATION, () => timer(0));
  });

  afterEach(() => {
    subscribes.onApplicationShutdown();
  });

  it('sets the payments destination’s events at boot', async () => {
    subscribes.onApplicationBootstrap();

    await vi.waitFor(() => expect(destinations.enabledEventsOf(DESTINATION)).toEqual(['v1.checkout.session.completed', 'v1.payment_intent.succeeded', 'v1.payment_intent.canceled', 'v1.refund.created', 'v1.refund.updated', 'v1.refund.failed', 'v1.charge.dispute.funds_withdrawn', 'v1.charge.dispute.closed']));
  });

  it('sets them once Stripe answers again, after it couldn’t be reached', async () => {
    destinations.goUnreachable();
    subscribes.onApplicationBootstrap();
    await vi.waitFor(() => expect(destinations.attempts()).toBeGreaterThan(0));

    destinations.comeBack();

    await vi.waitFor(() => expect(destinations.enabledEventsOf(DESTINATION)).toEqual(['v1.checkout.session.completed', 'v1.payment_intent.succeeded', 'v1.payment_intent.canceled', 'v1.refund.created', 'v1.refund.updated', 'v1.refund.failed', 'v1.charge.dispute.funds_withdrawn', 'v1.charge.dispute.closed']));
  });

  it('records on its trace each time Stripe couldn’t be reached', async () => {
    destinations.goUnreachable();
    subscribes.onApplicationBootstrap();
    await vi.waitFor(() => expect(destinations.attempts()).toBeGreaterThan(1));
    destinations.comeBack();
    await vi.waitFor(() => expect(destinations.enabledEventsOf(DESTINATION)).not.toEqual([]));

    const failures = exporter.getFinishedSpans().map(({ name, attributes, status }) => ({ name, attributes, status: status.code }));

    expect(failures).toEqual(
      Array(destinations.attempts() - 1).fill({
        name: 'payment events not set',
        attributes: { 'event_destination.id': DESTINATION.value(), 'exception.slug': 'payment-events-not-set' },
        status: SpanStatusCode.ERROR,
      }),
    );
  });

  it('stops trying at shutdown', async () => {
    destinations.goUnreachable();
    subscribes.onApplicationBootstrap();
    await vi.waitFor(() => expect(destinations.attempts()).toBeGreaterThan(0));

    subscribes.onApplicationShutdown();
    const attemptsAtShutdown = destinations.attempts();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(destinations.attempts()).toBe(attemptsAtShutdown);
  });
});
