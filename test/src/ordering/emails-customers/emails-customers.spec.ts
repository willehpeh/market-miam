import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, PollingSubscription, SHREDDED } from '@market-miam/event-sourcing';
import { EmailsCustomers, InMemoryCustomerEmails, InMemoryStalls, StorefrontAddresses } from '@market-miam/ordering';
import { orderBookStream, orderPlaced } from '../order-events';

describe('Emails Customers', () => {
  let store: InMemoryEventStore;
  let emails: InMemoryCustomerEmails;
  let stalls: InMemoryStalls;
  let subscription: PollingSubscription;
  let emailsCustomers: EmailsCustomers;

  beforeEach(() => {
    store = new InMemoryEventStore();
    emails = new InMemoryCustomerEmails();
    stalls = new InMemoryStalls();
    stalls.open({
      vendorId: 'vendor-id',
      marketId: 'market-id',
      name: 'Chez Marie',
      market: 'Marché de Belleville',
      subdomain: 'chez-marie',
      replyTo: 'contact@chezmarie.test',
    });
    emailsCustomers = new EmailsCustomers(emails, stalls, new StorefrontAddresses('https://{subdomain}.marketmiam.test'));
    subscription = new PollingSubscription(store, emailsCustomers, new InMemoryCheckpoint('emails-customers'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  it('tells the customer of an order placed that the stall received it, and where to follow it', async () => {
    given(orderPlaced());

    await subscription.poll();

    expect(emails.received()).toEqual([{
      orderId: 'order-id',
      to: 'customer@example.test',
      stall: { name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' },
      date: '2026-11-21',
      answerBy: '2026-11-21T11:52:00.000Z',
      statusPage: 'https://chez-marie.marketmiam.test/commande/market-id/2026-11-21/order-id',
    }]);
  });

  it('gives no reply address for a stall with none', async () => {
    stalls.open({ vendorId: 'vendor-id', marketId: 'market-id', name: 'Chez Marie', market: 'Marché de Belleville', subdomain: 'chez-marie' });
    given(orderPlaced());

    await subscription.poll();

    expect(emails.received().map(({ stall }) => stall)).toEqual([{ name: 'Chez Marie', market: 'Marché de Belleville' }]);
  });

  it('emails nothing once the customer’s address can no longer be read', async () => {
    given(orderPlaced({ customerEmail: SHREDDED }));

    await expect(subscription.poll()).resolves.toBeUndefined();
    expect(emails.received()).toEqual([]);
  });

  it('emails the customer once for an order placed handled twice', async () => {
    given(orderPlaced());

    await subscription.poll();
    await new PollingSubscription(store, emailsCustomers, new InMemoryCheckpoint('emails-customers')).poll();

    expect(emails.received()).toHaveLength(1);
  });
});
