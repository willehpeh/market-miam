import { describe, expect, it } from 'vitest';
import { ApplicationEventStore, DomainEvent, InMemoryEventStore, CurrentLineage } from '@market-miam/event-sourcing';

// Deliberately no registerSpanCapture: this file pins the no-SDK case, where the
// global tracer is a no-op whose spans carry the W3C invalid all-zero context.
// The valid-SDK stamping path is pinned by command-gateway.spec.ts.

const event: DomainEvent = { type: 'TestEvent', payload: {}, version: 1 };

const composed = () => new ApplicationEventStore(new InMemoryEventStore(), new CurrentLineage());

describe('ApplicationEventStore without a tracing SDK', () => {
  it('does not persist the no-op tracer’s invalid all-zero context as a traceparent', async () => {
    const store = composed();

    await store.append('stream-1', [event], 0, { vendorId: 'vendor-1' });

    const [stored] = await store.load('stream-1');
    expect(stored.metadata).toEqual({ vendorId: 'vendor-1' });
  });
});
