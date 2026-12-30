import { describe, expect, it } from 'vitest';
import { DomainEvent, EventStoreUnreachableError, InMemoryEventStore } from '@market-miam/event-sourcing';

describe('InMemoryEventStore outage', () => {
  it('refuses every read while unreachable', async () => {
    const store = new InMemoryEventStore();

    store.goUnreachable();

    await expect(store.page(['Seeded'], 0, 100)).rejects.toThrow(EventStoreUnreachableError);
    await expect(store.at(1)).rejects.toThrow(EventStoreUnreachableError);
    await expect(store.head()).rejects.toThrow(EventStoreUnreachableError);
    await expect(store.load('stream-1')).rejects.toThrow(EventStoreUnreachableError);
  });

  it('answers reads again once it has come back', async () => {
    const store = new InMemoryEventStore();
    store.seedWith('stream-1', [event('Seeded')]);

    store.goUnreachable();
    store.comeBack();

    expect((await store.page(['Seeded'], 0, 100)).events.map((e) => e.type)).toEqual(['Seeded']);
  });

  it('still takes appends while unreachable, to be read once it comes back', async () => {
    const store = new InMemoryEventStore();

    store.goUnreachable();
    await store.append('stream-1', [event('Appended')], 0);
    store.comeBack();

    expect((await store.page(['Appended'], 0, 100)).events.map((e) => e.type)).toEqual(['Appended']);
  });
});

function event(type: string): DomainEvent {
  return { type, payload: {}, version: 1 };
}
