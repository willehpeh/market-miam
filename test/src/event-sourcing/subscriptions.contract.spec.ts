import { describe, it, expect } from 'vitest';
import { subscriptionContract } from './subscription.contract';
import { FakeEventHandler } from './fake-event-handler';
import {
  EventHandler,
  InMemoryCheckpoint,
  InMemoryEventStore,
  ProjectionSubscription,
} from '@market-miam/event-sourcing';
import { Projection } from '@market-miam/event-sourcing';
import { answeringNoCommands, processorSubscription } from '../processor-subscription';

const asProjection = (handler: EventHandler): Projection => ({
  eventTypes: () => handler.eventTypes(),
  handle: (event) => handler.handle(event),
  reset: () => Promise.resolve(),
});

subscriptionContract('ProcessorSubscription', () => {
  const store = new InMemoryEventStore();
  return {
    writer: store,
    checkpoint: new InMemoryCheckpoint('sub-1'),
    subscribeWith: (handler, checkpoint) => processorSubscription(store, answeringNoCommands(handler), checkpoint),
  };
});

subscriptionContract('ProjectionSubscription', () => {
  const store = new InMemoryEventStore();
  return {
    writer: store,
    checkpoint: new InMemoryCheckpoint('sub-1'),
    subscribeWith: (handler, checkpoint) => new ProjectionSubscription(store, asProjection(handler), checkpoint),
  };
});

describe('A subscription’s checkpoint', () => {
  it('advances the checkpoint past a non-matching event', async () => {
    const store = new InMemoryEventStore();
    const checkpoint = new InMemoryCheckpoint('sub-1');
    const subscription = processorSubscription(store, answeringNoCommands(new FakeEventHandler(['Wanted'])), checkpoint);

    await store.append('stream-1', [{ type: 'Ignored', payload: {}, version: 1 }], 0);
    await subscription.poll();

    const [ignored] = await store.load('stream-1');
    expect(await checkpoint.read()).toBe(ignored.globalPosition);
  });
});
