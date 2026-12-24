import {
  Checkpoint,
  DomainEvent,
  EventHandler,
  EventStore,
  Subscription,
} from '@market-miam/event-sourcing';
import { describe, it, beforeEach, expect } from 'vitest';
import { FakeEventHandler } from './fake-event-handler';
import { SpyCheckpoint } from './spy-checkpoint';

export function subscriptionContract(
  implementationName: string,
  createSubject: () => {
    writer: EventStore;
    checkpoint: Checkpoint;
    subscribeWith: (handler: EventHandler, checkpoint: Checkpoint) => Subscription;
  },
): void {
  describe(`Subscription contract: ${implementationName}`, () => {
    let writer: EventStore;
    let checkpoint: Checkpoint;
    let subscribeWith: (handler: EventHandler, checkpoint: Checkpoint) => Subscription;
    let subscribe: (handler: EventHandler) => Subscription;

    beforeEach(() => {
      ({ writer, checkpoint, subscribeWith } = createSubject());
      subscribe = (handler) => subscribeWith(handler, checkpoint);
    });

    it('dispatches matching events to the handler in global order', async () => {
      const handler = new FakeEventHandler(['First', 'Second']);
      const subscription = subscribe(handler);

      await writer.append('stream-1', [dummyEvent('First'), dummyEvent('Second')], 0);
      await subscription.poll();

      expect(handler.handled().map((e) => e.type)).toEqual(['First', 'Second']);
    });

    it('does not dispatch events whose type the handler does not subscribe to', async () => {
      const handler = new FakeEventHandler(['Wanted']);
      const subscription = subscribe(handler);

      await writer.append('stream-1', [dummyEvent('Wanted'), dummyEvent('Ignored')], 0);
      await subscription.poll();

      expect(handler.handled().map((e) => e.type)).toEqual(['Wanted']);
    });

    it('does not redeliver events across successive polls', async () => {
      const handler = new FakeEventHandler(['First', 'Second']);
      const subscription = subscribe(handler);

      await writer.append('stream-1', [dummyEvent('First'), dummyEvent('Second')], 0);
      await subscription.poll();
      await subscription.poll();

      expect(handler.handled().map((e) => e.type)).toEqual(['First', 'Second']);
    });

    it('resumes from the checkpoint, delivering only events appended since the last poll', async () => {
      const handler = new FakeEventHandler(['First', 'Second', 'Third']);
      const subscription = subscribe(handler);

      await writer.append('stream-1', [dummyEvent('First'), dummyEvent('Second')], 0);
      await subscription.poll();

      await writer.append('stream-1', [dummyEvent('Third')], 2);
      await subscription.poll();

      expect(handler.handled().map((e) => e.type)).toEqual(['First', 'Second', 'Third']);
    });

    it('drains a backlog larger than one batch in a single poll, in order', async () => {
      const handler = new FakeEventHandler(['Bulk']);
      const subscription = subscribe(handler);
      const backlog = Array.from({ length: 120 }, () => dummyEvent('Bulk'));

      await writer.append('stream-1', backlog, 0);
      await subscription.poll();

      expect(handler.handled()).toHaveLength(120);
      const positions = handler.handled().map((e) => e.globalPosition);
      expect(positions).toEqual([...positions].sort((a, b) => a - b));
    });

    it('advances past non-matching events, delivering a later matching event', async () => {
      const handler = new FakeEventHandler(['Wanted']);
      const subscription = subscribe(handler);

      await writer.append('stream-1', [dummyEvent('Ignored')], 0);
      await subscription.poll();

      await writer.append('stream-1', [dummyEvent('Wanted')], 1);
      await subscription.poll();

      expect(handler.handled().map((e) => e.type)).toEqual(['Wanted']);
    });

    it('passes a run of events the handler does not subscribe to in one checkpoint advance, up to the last', async () => {
      const spy = new SpyCheckpoint(checkpoint);
      const subscription = subscribeWith(new FakeEventHandler(['Wanted']), spy);

      await writer.append('stream-1', [dummyEvent('Ignored'), dummyEvent('Ignored'), dummyEvent('Ignored')], 0);
      await subscription.poll();

      const [, , last] = await writer.load('stream-1');
      expect(spy.advances()).toEqual([last.globalPosition]);
    });

    it('leaves the checkpoint alone when there is no event to read', async () => {
      const spy = new SpyCheckpoint(checkpoint);
      const subscription = subscribeWith(new FakeEventHandler(['Wanted']), spy);

      await subscription.poll();

      expect(spy.advances()).toEqual([]);
    });

    it('gives a handled event between two such runs its own checkpoint advance', async () => {
      const spy = new SpyCheckpoint(checkpoint);
      const subscription = subscribeWith(new FakeEventHandler(['Wanted']), spy);

      await writer.append(
        'stream-1',
        [dummyEvent('Ignored'), dummyEvent('Ignored'), dummyEvent('Wanted'), dummyEvent('Ignored'), dummyEvent('Ignored')],
        0,
      );
      await subscription.poll();

      const [, runBefore, wanted, , runAfter] = await writer.load('stream-1');
      expect(spy.advances()).toEqual([runBefore.globalPosition, wanted.globalPosition, runAfter.globalPosition]);
    });
  });
}

function dummyEvent(type: string): DomainEvent {
  return { type, payload: {}, version: 1 };
}
