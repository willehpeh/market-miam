import { DomainEvent, EventStore, InMemoryEventStore, StoredEvent } from '@market-miam/event-sourcing';
import { CustomerDetailsErasures, EraseCustomerDetailsHandler, InMemoryMarketDayKeyStore } from '@market-miam/ordering';
import { clockAt } from '../../clock-at';

class SpyEventStore implements EventStore {
  private refused = 0;

  constructor(private readonly store: EventStore) {}

  async append(streamId: string, events: DomainEvent[], expectedStreamPosition: number): Promise<void> {
    await this.store.append(streamId, events, expectedStreamPosition).catch((error: unknown) => {
      this.refused += 1;
      throw error;
    });
  }

  load(streamId: string): Promise<StoredEvent[]> {
    return this.store.load(streamId);
  }

  refusedAppends(): number {
    return this.refused;
  }
}

describe('Erase customer details', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const sweepAt = (now: string) => new EraseCustomerDetailsHandler(new InMemoryMarketDayKeyStore(), clockAt('2026-06-24', now), new CustomerDetailsErasures(store)).execute();

  it('records the erasure of the customer details of every market day through yesterday', async () => {
    await sweepAt('2026-06-23T22:00:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: 'ordering-customer-details-erasure/2026-06-23',
        type: 'CustomerDetailsErased',
        payload: { through: '2026-06-23' },
      }),
    ]);
  });

  it('records a day’s erasure once, however many sweeps follow it that day', async () => {
    await sweepAt('2026-06-23T22:00:00.000Z');

    await expect(sweepAt('2026-06-23T23:00:00.000Z')).resolves.toBeUndefined();
    expect(store.newEvents()).toHaveLength(1);
  });

  it('has no append refused by the store on a later sweep that day', async () => {
    const spy = new SpyEventStore(store);
    const sweep = () => new EraseCustomerDetailsHandler(new InMemoryMarketDayKeyStore(), clockAt('2026-06-24'), new CustomerDetailsErasures(spy)).execute();
    await sweep();

    await sweep();

    expect(spy.refusedAppends()).toBe(0);
  });
});
