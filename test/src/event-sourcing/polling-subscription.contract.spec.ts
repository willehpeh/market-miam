import { describe, it, expect } from 'vitest';
import { subscriptionContract } from './subscription.contract';
import { FakeEventHandler } from './fake-event-handler';
import {
  InMemoryCheckpoint,
  InMemoryEventStore,
  PollingSubscription,
} from '@market-miam/event-sourcing';

subscriptionContract('PollingSubscription', () => {
  const store = new InMemoryEventStore();
  return {
    writer: store,
    checkpoint: new InMemoryCheckpoint('sub-1'),
    subscribeWith: (handler, checkpoint) => new PollingSubscription(store, handler, checkpoint),
  };
});

describe('PollingSubscription checkpoint advancement', () => {
  it('advances the checkpoint past a non-matching event', async () => {
    const store = new InMemoryEventStore();
    const checkpoint = new InMemoryCheckpoint('sub-1');
    const subscription = new PollingSubscription(
      store,
      new FakeEventHandler(['Wanted']),
      checkpoint,
    );

    await store.append('stream-1', [{ type: 'Ignored', payload: {}, version: 1 }], 0);
    await subscription.poll();

    const [ignored] = await store.load('stream-1');
    expect(await checkpoint.read()).toBe(ignored.globalPosition);
  });
});
