import { describe, expect, it } from 'vitest';
import {
  ApplicationEventStore,
  InMemoryEventStore,
  Lineage,
  LineageDispatcher,
  LineageNotOpenError,
} from '@market-miam/event-sourcing';

describe('Lineage propagation', () => {
  it('stamps one root id as both correlationId and causationId onto events appended during a root dispatch', async () => {
    const ids = stubIds(['root-1']);
    const store = new InMemoryEventStore();
    const context = new Lineage();
    const contextualStore = new ApplicationEventStore(store, context);
    const dispatcher = new LineageDispatcher(context, ids);

    await dispatcher.dispatch(async () => {
      await contextualStore.append(
        'stream-1',
        [{ type: 'First', payload: {}, version: 1 }],
        0,
        { vendorId: 'v1' },
      );
    });

    expect(await store.load('stream-1')).toEqual([
      expect.objectContaining({
        metadata: { vendorId: 'v1', correlationId: 'root-1', causationId: 'root-1' },
      }),
    ]);
  });

  it('refuses to continue for an operator when no lineage is open, rather than run without its ids', () => {
    expect(() => new Lineage().runForOperator('operator-1', () => 'ran')).toThrow(LineageNotOpenError);
  });
});

function stubIds(ids: string[]): () => string {
  const queue = [...ids];
  return () => {
    const next = queue.shift();
    if (next === undefined) {
      throw new Error('stubIds exhausted');
    }
    return next;
  };
}
