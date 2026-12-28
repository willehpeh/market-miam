import { Command } from '@nestjs/cqrs';
import { describe, expect, it } from 'vitest';
import { DateClock } from '@market-miam/common';
import {
  ApplicationEventStore,
  CheckpointedProcessor,
  InMemoryCheckpoint,
  InMemoryEventStore,
  InMemoryFailedEvents,
  Lineage,
  LineageDispatcher,
  LineageNotOpenError,
  Outages,
  Processor,
  ProcessorSubscription,
  Tries,
} from '@market-miam/event-sourcing';
import { FakeCommandGateway } from '../fake-command-gateway';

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

class RecordCapture extends Command<void> {}

@CheckpointedProcessor('captures-payments')
class FakeProcessor implements Processor {
  eventTypes(): string[] {
    return ['OrderAccepted'];
  }

  process(): Promise<Command<unknown>[]> {
    return Promise.resolve([new RecordCapture()]);
  }
}

describe('The lineage of what a processor’s command records', () => {
  const accepted = { type: 'OrderAccepted', payload: {}, version: 1 };
  const captured = { type: 'PaymentCaptured', payload: {}, version: 1 };

  async function capturing() {
    const store = new InMemoryEventStore();
    const lineage = new Lineage();
    const recording = new ApplicationEventStore(store, lineage);
    let captures = 0;
    const commands = new FakeCommandGateway().handling(RecordCapture, {
      execute: () => recording.append('payments', [captured], captures++, { vendorId: 'marie' }),
    });
    const subscription = new ProcessorSubscription(store, new FakeProcessor(), new InMemoryCheckpoint('captures-payments'), {
      name: 'captures-payments',
      tries: Tries.upTo(7, { processor: 'captures-payments', outages: new Outages(), clock: new DateClock() }),
      failedEvents: new InMemoryFailedEvents(),
      commands,
      lineage,
    });
    await store.append('orders', [accepted], 0, { vendorId: 'marie', correlationId: 'the-customer’s-request', causationId: 'the-customer’s-request' });
    const [order] = await store.load('orders');
    return { store, subscription, order };
  }

  it('keeps the correlation of the event the processor handled, and names that event as the cause', async () => {
    const { store, subscription, order } = await capturing();

    await subscription.poll();

    expect((await store.load('payments')).map(({ metadata }) => metadata)).toEqual([
      { vendorId: 'marie', correlationId: 'the-customer’s-request', causationId: order.id },
    ]);
  });

  it('does the same when an event set aside is run again', async () => {
    const { store, subscription, order } = await capturing();

    await subscription.runAgain(order);

    expect((await store.load('payments')).map(({ metadata }) => metadata)).toEqual([
      { vendorId: 'marie', correlationId: 'the-customer’s-request', causationId: order.id },
    ]);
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
