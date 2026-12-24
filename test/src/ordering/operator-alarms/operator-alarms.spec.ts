import { CheckpointedProjection, DomainEvent, InMemoryCheckpoint, InMemoryEventStore, PollingSubscription, Projection } from '@market-miam/event-sourcing';
import { InMemoryOperatorAlarms, OperatorAlarmsStore } from '@market-miam/ordering';
import { orderBookStream, paymentCapturedByHand, wrongCodeAlarmTripped } from '../order-events';

@CheckpointedProjection('operator-alarms')
class OperatorAlarmsProjection implements Projection {
  constructor(private readonly store: OperatorAlarmsStore) {}

  eventTypes(): string[] {
    return [];
  }

  async handle(): Promise<void> {
    return;
  }

  reset(): Promise<void> {
    return this.store.clear();
  }
}

describe('Operator Alarms', () => {
  let store: InMemoryEventStore;
  let alarms: InMemoryOperatorAlarms;
  let subscription: PollingSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    alarms = new InMemoryOperatorAlarms();
    subscription = new PollingSubscription(store, new OperatorAlarmsProjection(alarms), new InMemoryCheckpoint('operator-alarms'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  it('lists a wrong-code alarm tripped, with its vendor’s market day and when', async () => {
    given(wrongCodeAlarmTripped({ trippedAt: '2026-11-21T11:50:00.000Z' }));

    await subscription.poll();

    expect(await alarms.newestFirst()).toEqual([
      { kind: 'wrong-codes', vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21', raisedAt: '2026-11-21T11:50:00.000Z' },
    ]);
  });
});
