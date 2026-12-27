import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, PollingSubscription, Subscription } from '@market-miam/event-sourcing';
import { beforeEach, describe, expect, it } from 'vitest';
import { FakeEventHandler } from './fake-event-handler';

class InMemoryFailedEvents {
  positions(): number[] {
    return [];
  }
}

class Tries {
  static upTo(...limitAndList: [number, InMemoryFailedEvents]): Tries {
    return new Tries(limitAndList);
  }

  private constructor(readonly limitAndList: [number, InMemoryFailedEvents]) {}
}

describe('A processor whose handler fails on an event', () => {
  let store: InMemoryEventStore;
  let handler: FakeEventHandler;
  let failedEvents: InMemoryFailedEvents;
  let processor: Subscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    handler = new FakeEventHandler(['OrderAccepted']);
    failedEvents = new InMemoryFailedEvents();
    const options = { name: 'captures-payments', tries: Tries.upTo(7, failedEvents) };
    processor = new PollingSubscription(store, handler, new InMemoryCheckpoint('captures-payments'), options);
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
});

function orderAccepted(): DomainEvent {
  return { type: 'OrderAccepted', payload: {}, version: 1 };
}

async function poll(subscription: Subscription, times: number): Promise<void> {
  for (let tries = 0; tries < times; tries++) {
    await subscription.poll().catch(() => undefined);
  }
}
