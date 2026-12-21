import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, PollingSubscription } from '@market-miam/event-sourcing';
import { EmailsVendors, InMemoryVendorEmails } from '@market-miam/ordering';
import { orderBookStream, orderPlaced } from '../order-events';

describe('Emails Vendors', () => {
  let store: InMemoryEventStore;
  let emails: InMemoryVendorEmails;
  let subscription: PollingSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    emails = new InMemoryVendorEmails();
    subscription = new PollingSubscription(store, new EmailsVendors(emails), new InMemoryCheckpoint('emails-vendors'));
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
