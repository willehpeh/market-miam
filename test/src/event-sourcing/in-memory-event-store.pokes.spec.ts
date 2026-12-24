import { describe, expect, it } from 'vitest';
import { DomainEvent, InMemoryEventStore, Poke } from '@market-miam/event-sourcing';
import { FakeEventHandler } from './fake-event-handler';

const event = (type: string): DomainEvent => ({ type, payload: {}, version: 1 });

describe('InMemoryEventStore pokes', () => {
  it('pokes once for each type in an append, each poke for the subscriptions that handle that type', async () => {
    const store = new InMemoryEventStore();
    const pokes: Poke[] = [];
    store.notifications().subscribe((poke) => pokes.push(poke));

    await store.append('stream-1', [event('Thing'), event('Thing'), event('Other')], 0);

    const handled = ['Thing', 'Other'];
    const wokenByEach = pokes.map((poke) => handled.filter((type) => poke.wakes('a-subscription', new FakeEventHandler([type]))));
    expect(wokenByEach).toEqual([['Thing'], ['Other']]);
  });
});
