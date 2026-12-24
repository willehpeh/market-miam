import { CheckpointedProcessor, DomainEvent, InMemoryCheckpoint, InMemoryEventStore, PollingSubscription, Processor } from '@market-miam/event-sourcing';
import { InMemoryOperatorEmails, OperatorEmails } from '@market-miam/ordering';
import { orderBookStream, wrongCodeAlarmTripped } from '../order-events';

@CheckpointedProcessor('emails-operator')
class EmailsOperator implements Processor {
  constructor(private readonly emails: OperatorEmails) {}

  async handle(): Promise<void> {
    return;
  }

  eventTypes(): string[] {
    return [];
  }
}

describe('Emails Operator', () => {
  let store: InMemoryEventStore;
  let emails: InMemoryOperatorEmails;
  let subscription: PollingSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    emails = new InMemoryOperatorEmails();
    subscription = new PollingSubscription(store, new EmailsOperator(emails), new InMemoryCheckpoint('emails-operator'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  it('emails the operator of a wrong-code alarm tripped: the vendor, the market, its date and when', async () => {
    given(wrongCodeAlarmTripped({ trippedAt: '2026-11-21T11:50:00.000Z' }));

    await subscription.poll();

    expect(emails.sent()).toEqual([{ vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21', trippedAt: '2026-11-21T11:50:00.000Z' }]);
  });
});
