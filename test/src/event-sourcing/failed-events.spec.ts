import {
  DomainEvent,
  InMemoryCheckpoint,
  InMemoryEventStore,
  InMemoryFailedEvents,
  Outages,
  PollingSubscription,
  Subscription,
  Tries,
} from '@market-miam/event-sourcing';
import { beforeEach, describe, expect, it } from 'vitest';
import { FakeEventHandler } from './fake-event-handler';

class PaymentsUnreachableError extends Error {}

describe('A processor whose handler fails on an event', () => {
  let store: InMemoryEventStore;
  let handler: FakeEventHandler;
  let failedEvents: InMemoryFailedEvents;
  let outages: Outages;
  let processor: Subscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    handler = new FakeEventHandler(['OrderAccepted']);
    failedEvents = new InMemoryFailedEvents();
    outages = new Outages();
    processor = new PollingSubscription(store, handler, new InMemoryCheckpoint('captures-payments'), {
      tries: Tries.upTo(7, { failedEvents, outages }),
    });
  });

  it("sets aside an event that fails seven times, and handles the next vendor's event", async () => {
    await store.append('marie', [orderAccepted()], 0);
    await store.append('paul', [orderAccepted()], 0);
    handler.failOn('marie');

    await poll(processor, 7);

    const [maries] = await store.load('marie');
    expect(failedEvents.positions()).toEqual([maries.globalPosition]);
    expect(handler.handled().map((event) => event.streamId)).toEqual(['paul']);
  });

  it('handles an event that succeeds on its seventh try, setting nothing aside', async () => {
    await store.append('marie', [orderAccepted()], 0);
    handler.failOn('marie');
    await poll(processor, 6);

    handler.recover();
    await poll(processor, 1);

    expect(handler.handled().map((event) => event.streamId)).toEqual(['marie']);
    expect(failedEvents.positions()).toEqual([]);
  });

  it('sets nothing aside during an outage, however many tries, and handles the event once the outage ends', async () => {
    outages.add(PaymentsUnreachableError);
    await store.append('marie', [orderAccepted()], 0);
    handler.failOn('marie', new PaymentsUnreachableError());
    await poll(processor, 8);

    handler.recover();
    await poll(processor, 1);

    expect(failedEvents.positions()).toEqual([]);
    expect(handler.handled().map((event) => event.streamId)).toEqual(['marie']);
  });

  it("stays on the failing event while the list can't be written, then sets it aside and goes on", async () => {
    await store.append('marie', [orderAccepted()], 0);
    await store.append('paul', [orderAccepted()], 0);
    handler.failOn('marie');
    failedEvents.goUnreachable();
    await poll(processor, 7);
    const handledWithoutTheList = handler.handled();

    failedEvents.comeBack();
    await poll(processor, 1);

    const [maries] = await store.load('marie');
    expect(handledWithoutTheList).toEqual([]);
    expect(failedEvents.positions()).toEqual([maries.globalPosition]);
    expect(handler.handled().map((event) => event.streamId)).toEqual(['paul']);
  });
});

function orderAccepted(): DomainEvent {
  return { type: 'OrderAccepted', payload: {}, version: 1 };
}

async function poll(subscription: Subscription, times: number): Promise<void> {
  for (let tries = 0; tries < times; tries++) {
    await subscription.poll().catch(() => undefined);
  }
}
