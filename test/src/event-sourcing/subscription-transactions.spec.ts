import { beforeEach, describe, expect, it } from 'vitest';
import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, InMemoryUnitOfWork, ProjectionSubscription } from '@market-miam/event-sourcing';
import { processorSubscription } from '../processor-subscription';

const orderAccepted = (): DomainEvent => ({ type: 'OrderAccepted', payload: {}, version: 1 });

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
    await processorSubscription(store, handler, new InMemoryCheckpoint('captures-payments'), unitOfWork).poll();

    expect(transactionOpenWhileHandling).toBe(false);
  });

  it('a projection’s: the transaction that moves its checkpoint, so its view and its position commit together', async () => {
    await new ProjectionSubscription(store, handler, new InMemoryCheckpoint('order-list'), { unitOfWork }).poll();

    expect(transactionOpenWhileHandling).toBe(true);
  });
});
