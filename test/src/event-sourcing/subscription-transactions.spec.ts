import { beforeEach, describe, expect, it } from 'vitest';
import { Checkpoint, DomainEvent, InMemoryCheckpoint, InMemoryEventStore, InMemoryUnitOfWork, ProjectionSubscription } from '@market-miam/event-sourcing';
import { processorSubscription } from '../processor-subscription';

const orderAccepted = (): DomainEvent => ({ type: 'OrderAccepted', payload: {}, version: 1 });

class SpyCheckpoint implements Checkpoint {
  private readonly inner = new InMemoryCheckpoint('captures-payments');
  private readonly transactionsOpenAtEachAdvance: boolean[] = [];

  constructor(private readonly unitOfWork: InMemoryUnitOfWork) {}

  read(): Promise<number> {
    return this.inner.read();
  }

  advance(from: number, to: number): Promise<void> {
    this.transactionsOpenAtEachAdvance.push(this.unitOfWork.isOpen());
    return this.inner.advance(from, to);
  }

  reset(): Promise<void> {
    return this.inner.reset();
  }

  advancedInATransaction(): boolean[] {
    return this.transactionsOpenAtEachAdvance;
  }
}

describe('What a subscription keeps open while its handler runs', () => {
  let store: InMemoryEventStore;
  let unitOfWork: InMemoryUnitOfWork;
  let transactionOpenWhileHandling: boolean | undefined;

  const handler = {
    eventTypes: () => ['OrderAccepted'],
    handle: async () => {
      transactionOpenWhileHandling = unitOfWork.isOpen();
    },
    reset: () => Promise.resolve(),
  };

  beforeEach(async () => {
    store = new InMemoryEventStore();
    unitOfWork = new InMemoryUnitOfWork();
    transactionOpenWhileHandling = undefined;
    await store.append('marie', [orderAccepted()], 0);
  });

  it('a processor’s: no transaction, so its call to an outside service holds no database connection', async () => {
    await processorSubscription(store, handler, new InMemoryCheckpoint('captures-payments'), { unitOfWork }).poll();

    expect(transactionOpenWhileHandling).toBe(false);
  });

  it('a projection’s: the transaction that moves its checkpoint, so its view and its position commit together', async () => {
    await new ProjectionSubscription(store, handler, new InMemoryCheckpoint('order-list'), { unitOfWork }).poll();

    expect(transactionOpenWhileHandling).toBe(true);
  });

  it('a processor’s checkpoint moves after its handler, in a transaction of its own', async () => {
    const checkpoint = new SpyCheckpoint(unitOfWork);

    await processorSubscription(store, handler, checkpoint, { unitOfWork }).poll();

    expect(transactionOpenWhileHandling).toBe(false);
    expect(checkpoint.advancedInATransaction()).toEqual([true]);
  });

  it('a processor’s checkpoint stays where it was when its handler fails, so the event is handled again', async () => {
    const checkpoint = new InMemoryCheckpoint('captures-payments');
    const failing = { eventTypes: () => ['OrderAccepted'], handle: () => Promise.reject(new Error('Stripe refused')) };

    await processorSubscription(store, failing, checkpoint, { unitOfWork }).poll().catch(() => undefined);

    expect(await checkpoint.read()).toBe(0);
  });
});
