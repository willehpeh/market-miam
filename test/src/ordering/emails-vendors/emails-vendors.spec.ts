import { Instant, StubClock } from '@market-miam/common';
import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, ProcessorSubscription } from '@market-miam/event-sourcing';
import { EmailsVendors, InMemoryVendorEmails, VendorAppAddresses } from '@market-miam/ordering';
import { orderBookStream, orderPlaced } from '../order-events';
import { processorSubscription } from '../../processor-subscription';
import { processorContract } from '../../processor.contract';

describe('Emails Vendors', () => {
  let now: string;
  let store: InMemoryEventStore;
  let emails: InMemoryVendorEmails;
  let subscription: ProcessorSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    emails = new InMemoryVendorEmails();
    now = '2026-11-21T11:42:00.000Z';
    const clock = new StubClock(() => new Instant(now));
    subscription = processorSubscription(store, new EmailsVendors(emails, clock, new VendorAppAddresses('https://vendor.marketmiam.test')), new InMemoryCheckpoint('emails-vendors'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  processorContract('emails-vendors', {
    store: () => store,
    processor: () => new EmailsVendors(emails, new StubClock(() => new Instant(now)), new VendorAppAddresses('https://vendor.marketmiam.test')),
    examples: { OrderPlaced: () => given(orderPlaced()) },
  });

  it('emails the vendor of an order placed that it is to answer: its number, its total and the time to answer by', async () => {
    given(orderPlaced({
      number: 3,
      lines: [{ dishId: 'dish-a', name: 'Dish', quantity: 2, unitPrice: 1100, vatBasisPoints: 1000 }],
      answerBy: '2026-11-21T11:52:00.000Z',
    }));

    await subscription.poll();

    expect(emails.sent()).toEqual([expect.objectContaining({ vendorId: 'vendor-id', orderId: 'order-id', number: 3, total: 2200, answerBy: '2026-11-21T11:52:00.000Z' })]);
  });

  it('tells the vendor where to answer the order: the market day’s live screen', async () => {
    given(orderPlaced());

    await subscription.poll();

    expect(emails.sent().map(({ liveScreen }) => liveScreen)).toEqual(['https://vendor.marketmiam.test/dashboard/market/market-id/2026-11-21']);
  });

  it('emails nothing of an order placed once its time to answer has passed', async () => {
    given(orderPlaced({ answerBy: '2026-11-21T11:52:00.000Z' }));
    now = '2026-11-21T11:52:00.001Z';

    await subscription.poll();

    expect(emails.sent()).toEqual([]);
  });
});
