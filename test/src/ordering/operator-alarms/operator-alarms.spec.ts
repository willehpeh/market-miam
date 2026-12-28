import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, ProjectionSubscription } from '@market-miam/event-sourcing';
import { InMemoryOperatorAlarms, OperatorAlarmsProjection } from '@market-miam/ordering';
import { orderBookStream, paymentCapturedByHand, wrongCodeAlarmTripped } from '../order-events';

describe('Operator Alarms', () => {
  let store: InMemoryEventStore;
  let alarms: InMemoryOperatorAlarms;
  let subscription: ProjectionSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    alarms = new InMemoryOperatorAlarms();
    subscription = new ProjectionSubscription(store, new OperatorAlarmsProjection(alarms), new InMemoryCheckpoint('operator-alarms'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  it('lists a wrong-code alarm tripped, with its vendor’s market day and when', async () => {
    given(wrongCodeAlarmTripped({ trippedAt: '2026-11-21T11:50:00.000Z' }));

    await subscription.poll();

    expect(await alarms.newestFirst()).toEqual([
      { kind: 'wrong-codes', vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21', raisedAt: '2026-11-21T11:50:00.000Z' },
    ]);
  });
  it('lists a payment captured by hand, with its vendor’s market day, the payment and when', async () => {
    given(paymentCapturedByHand({ paymentId: 'payment-id', capturedAt: '2026-11-21T11:46:00.000Z' }));

    await subscription.poll();

    expect(await alarms.newestFirst()).toEqual([
      { kind: 'payment-captured-by-hand', vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21', raisedAt: '2026-11-21T11:46:00.000Z', paymentId: 'payment-id' },
    ]);
  });
});
