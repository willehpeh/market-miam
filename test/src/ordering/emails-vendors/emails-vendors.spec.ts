import { Clock, Instant, StubClock } from '@market-miam/common';
import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, PollingSubscription, Processor } from '@market-miam/event-sourcing';
import { EmailsVendors, InMemoryVendorEmails, VendorEmails } from '@market-miam/ordering';
import { orderBookStream, orderPlaced } from '../order-events';

const EmailsVendorsByTheClock = EmailsVendors as unknown as new (emails: VendorEmails, clock: Clock) => Processor;

describe('Emails Vendors', () => {
  let now: string;
  let store: InMemoryEventStore;
  let emails: InMemoryVendorEmails;
  let subscription: PollingSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    emails = new InMemoryVendorEmails();
    now = '2026-11-21T11:42:00.000Z';
    const clock = new StubClock(() => new Instant(now));
    subscription = new PollingSubscription(store, new EmailsVendorsByTheClock(emails, clock), new InMemoryCheckpoint('emails-vendors'));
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

  it('emails nothing of an order placed once its time to answer has passed', async () => {
    given(orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' }));
    now = '2026-11-21T11:52:00.001Z';

    await subscription.poll();

    expect(emails.sent()).toEqual([]);
  });
});
