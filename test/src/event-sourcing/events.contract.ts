import { DomainEvent, Events, EventStore } from '@market-miam/event-sourcing';
import { describe, it, beforeEach, expect } from 'vitest';

const PAGE = 100;

class NoEventAtPositionError extends Error {}

export function eventsContract(
  implementationName: string,
  createSubject: () => { writer: EventStore; events: Events },
): void {
  describe(`Events contract: ${implementationName}`, () => {
    let writer: EventStore;
    let events: Events;

    beforeEach(() => {
      ({ writer, events } = createSubject());
    });

    it('loadFrom(0) returns all events across streams in global order', async () => {
      await writer.append('stream-1', [dummyEvent('A1')], 0);
      await writer.append('stream-2', [dummyEvent('B1')], 0);
      await writer.append('stream-1', [dummyEvent('A2')], 1);

      const types = (await events.loadFrom(0, PAGE)).map((e) => e.type);

      expect(types).toEqual(['A1', 'B1', 'A2']);
    });

    it('loadFrom excludes events at or below the given position', async () => {
      await writer.append(
        'stream-1',
        [dummyEvent('First'), dummyEvent('Second'), dummyEvent('Third')],
        0,
      );

      const all = await events.loadFrom(0, PAGE);
      const secondPosition = all[1].globalPosition;

      const after = (await events.loadFrom(secondPosition, PAGE)).map((e) => e.type);

      expect(after).toEqual(['Third']);
    });

    it('loadFrom returns an empty array when no events lie beyond the position', async () => {
      expect(await events.loadFrom(0, PAGE)).toEqual([]);

      await writer.append('stream-1', [dummyEvent('First')], 0);
      const all = await events.loadFrom(0, PAGE);
      const lastPosition = all[all.length - 1].globalPosition;

      expect(await events.loadFrom(lastPosition, PAGE)).toEqual([]);
    });

    it('loadFrom returns at most `limit` events from the position', async () => {
      await writer.append(
        'stream-1',
        [dummyEvent('First'), dummyEvent('Second'), dummyEvent('Third')],
        0,
      );

      const firstTwo = (await events.loadFrom(0, 2)).map((e) => e.type);

      expect(firstTwo).toEqual(['First', 'Second']);
    });

    it('a page answers only the events of the types asked for, in the order of the log', async () => {
      await writer.append('stream-1', [dummyEvent('Wanted'), dummyEvent('Other')], 0);
      await writer.append('stream-2', [dummyEvent('AlsoWanted')], 0);
      await writer.append('stream-1', [dummyEvent('Wanted')], 2);

      const page = await events.page(['Wanted', 'AlsoWanted'], 0, PAGE);

      expect(page.events.map((event) => [event.type, event.streamId])).toEqual([
        ['Wanted', 'stream-1'],
        ['AlsoWanted', 'stream-2'],
        ['Wanted', 'stream-1'],
      ]);
    });

    it('a page says how far it read, when the last event read is of another type', async () => {
      await writer.append('stream-1', [dummyEvent('Wanted'), dummyEvent('Other'), dummyEvent('Other')], 0);

      const page = await events.page(['Wanted'], 0, PAGE);

      expect(page.readTo).toBe(await events.head());
    });

    it('a page of a log with nothing further answers no events and the position it was asked from', async () => {
      await writer.append('stream-1', [dummyEvent('Wanted')], 0);
      const head = await events.head();

      const page = await events.page(['Wanted'], head, PAGE);

      expect(page).toEqual({ events: [], readTo: head });
    });

    it('a page reads at most `limit` positions, leaving a matching event beyond them for the next page', async () => {
      await writer.append('stream-1', [dummyEvent('Other'), dummyEvent('Other'), dummyEvent('Wanted')], 0);

      const first = await events.page(['Wanted'], 0, 2);
      const next = await events.page(['Wanted'], first.readTo, 2);

      expect(first.events).toEqual([]);
      expect(next.events.map((event) => event.type)).toEqual(['Wanted']);
      expect(next.readTo).toBe(await events.head());
    });

    it('answers the event stored at a position', async () => {
      await writer.append('stream-1', [dummyEvent('First'), dummyEvent('Second'), dummyEvent('Third')], 0);
      const [, second] = await writer.load('stream-1');

      const found = await events.at(second.globalPosition);

      expect(found).toEqual(second);
    });

    it('refuses a position that holds no event', async () => {
      await writer.append('stream-1', [dummyEvent('First')], 0);
      const beyond = (await events.head()) + 1;

      await expect(events.at(beyond)).rejects.toThrow(NoEventAtPositionError);
    });

    it('head is 0 when nothing has been stored', async () => {
      expect(await events.head()).toBe(0);
    });

    it('head is the global position of the most recently stored event', async () => {
      await writer.append('stream-1', [dummyEvent('First'), dummyEvent('Second')], 0);

      const all = await events.loadFrom(0, PAGE);

      expect(await events.head()).toBe(all[all.length - 1].globalPosition);
    });

    it('head advances as further events are appended', async () => {
      await writer.append('stream-1', [dummyEvent('First')], 0);
      const afterFirst = await events.head();

      await writer.append('stream-2', [dummyEvent('Second')], 0);

      expect(await events.head()).toBeGreaterThan(afterFirst);
    });
  });
}

function dummyEvent(type: string): DomainEvent {
  return { type, payload: {}, version: 1 };
}
