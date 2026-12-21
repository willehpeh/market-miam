import { CheckpointedProcessor, DomainEvent, InMemoryCheckpoint, InMemoryEventStore, PollingSubscription, Processor } from '@market-miam/event-sourcing';
import { orderBookStream, orderPlaced } from '../order-events';

type OrderToAnswerSnapshot = { vendorId: string; orderId: string; number: number; total: number; answerBy: string };

class InMemoryVendorEmails {
  sent(): OrderToAnswerSnapshot[] {
    return [];
  }
}

@CheckpointedProcessor('emails-vendors')
class EmailsVendors implements Processor {
  async handle(): Promise<void> {
    return;
  }

  eventTypes(): string[] {
    return ['OrderPlaced'];
  }
}

describe('Emails Vendors', () => {
  let store: InMemoryEventStore;
  let emails: InMemoryVendorEmails;
  let subscription: PollingSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    emails = new InMemoryVendorEmails();
    subscription = new PollingSubscription(store, new EmailsVendors(), new InMemoryCheckpoint('emails-vendors'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  it('emails the vendor of an order placed that it is to answer: its number, its total and the time to answer by', async () => {
    given(orderPlaced({
      number: 3,
      lines: [{ dishId: 'dish-a', name: 'Dish', quantity: 2, unitPrice: 1100, vatBasisPoints: 1000 }],
      answerBy: '2026-11-21T11:52:00.000Z',
    }));

    await subscription.poll();

    expect(emails.sent()).toEqual([{ vendorId: 'vendor-id', orderId: 'order-id', number: 3, total: 2200, answerBy: '2026-11-21T11:52:00.000Z' }]);
  });
});
