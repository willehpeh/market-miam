import { describe, expect, it } from 'vitest';
import { EventStoreUnreachableError, InMemoryEventStore } from '@market-miam/event-sourcing';

describe('InMemoryEventStore outage', () => {
  it('refuses every read while unreachable', async () => {
    const store = new InMemoryEventStore();

    store.goUnreachable();

    await expect(store.loadFrom(0, 100)).rejects.toThrow(EventStoreUnreachableError);
    await expect(store.head()).rejects.toThrow(EventStoreUnreachableError);
    await expect(store.load('stream-1')).rejects.toThrow(EventStoreUnreachableError);
  });
});
