import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, ProcessorSubscription, SHREDDED } from '@market-miam/event-sourcing';
import { EmailsCustomers, InMemoryCustomerEmails, InMemorySellers, InMemoryStalls, OrderBooks, StorefrontAddresses } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { orderLeftUnpaid, dayClosedByHand, orderAccepted, orderBookStream, orderCapturedByHand, orderCollected, orderCollectedWithoutCode, orderCancelled, orderExpired, orderNotCollected, orderForfeitedByVendor, orderNotPlaced, orderPlaced, orderRefundedInFull, paymentCapturedByHand, paymentRefunded, paymentTaken, refundFailed, orderRefusedByClosing, orderRefusedForSoldOutDish, orderReleased, orderWithdrawn } from '../order-events';
import { processorSubscription } from '../../processor-subscription';

describe('Emails Customers', () => {
  let store: InMemoryEventStore;
  let emails: InMemoryCustomerEmails;
  let stalls: InMemoryStalls;
  let sellers: InMemorySellers;
  let subscription: ProcessorSubscription;
  let emailsCustomers: EmailsCustomers;

  beforeEach(() => {
    store = new InMemoryEventStore();
    emails = new InMemoryCustomerEmails();
    stalls = new InMemoryStalls();
    sellers = new InMemorySellers();
    stalls.open({
      vendorId: 'vendor-id',
      marketId: 'market-id',
      name: 'Chez Marie',
      market: 'Marché de Belleville',
      subdomain: 'chez-marie',
      replyTo: 'contact@chezmarie.test',
    });
    emailsCustomers = new EmailsCustomers(emails, stalls, new StorefrontAddresses('https://{subdomain}.marketmiam.test'), new OrderBooks(new VendorScopedEvents(store)), sellers);
    subscription = processorSubscription(store, emailsCustomers, new InMemoryCheckpoint('emails-customers'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  it('tells the customer of an order placed that the stall received it, and where to follow it', async () => {
    given(orderPlaced());

    await subscription.poll();

    expect(emails.sent()).toEqual([{
      orderId: 'order-id',
      to: 'customer@example.test',
      stall: { name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' },
      date: '2026-11-21',
      answerBy: '2026-11-21T11:57:00.000Z',
      statusPage: 'https://chez-marie.marketmiam.test/commande/market-id/2026-11-21/order-id',
      privacyPolicy: 'https://chez-marie.marketmiam.test/confidentialite',
    }]);
  });

  it.each(['chez-marie', 'chez-mohamed'])("gives an email from %s the address of that stall's own privacy policy", async (subdomain) => {
    stalls.open({ vendorId: 'vendor-id', marketId: 'market-id', name: 'Le stand', market: 'Marché de Belleville', subdomain });
    given(orderPlaced());

    await subscription.poll();

    expect(emails.sent().map(({ privacyPolicy }) => privacyPolicy)).toEqual([`https://${subdomain}.marketmiam.test/confidentialite`]);
  });

  it('gives no reply address for a stall with none', async () => {
    stalls.open({ vendorId: 'vendor-id', marketId: 'market-id', name: 'Chez Marie', market: 'Marché de Belleville', subdomain: 'chez-marie' });
    given(orderPlaced());

    await subscription.poll();

    expect(emails.sent().map(({ stall }) => stall)).toEqual([{ name: 'Chez Marie', market: 'Marché de Belleville' }]);
  });

  it('emails nothing once the customer’s address can no longer be read', async () => {
    given(orderPlaced({ customerEmail: SHREDDED }));

    await expect(subscription.poll()).resolves.toBeUndefined();
    expect(emails.sent()).toEqual([]);
  });

  it('emails the customer once for an order placed handled twice', async () => {
    given(orderPlaced());

    await subscription.poll();
    await processorSubscription(store, emailsCustomers, new InMemoryCheckpoint('emails-customers')).poll();

    expect(emails.sent()).toHaveLength(1);
  });

  it('tells the customer of an order refused for a sold-out dish that it ended, at the address it was placed with', async () => {
    given(orderPlaced({ customerEmail: 'marie@example.test' }), orderRefusedForSoldOutDish());

    await subscription.poll();

    expect(emails.sent()).toContainEqual({
      orderId: 'order-id',
      to: 'marie@example.test',
      stall: { name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' },
      date: '2026-11-21',
      reason: 'sold-out',
      soldOut: { name: 'Dish' },
      statusPage: 'https://chez-marie.marketmiam.test/commande/market-id/2026-11-21/order-id',
      privacyPolicy: 'https://chez-marie.marketmiam.test/confidentialite',
    });
  });

  it.each([
    { ending: orderRefusedByClosing(), reason: 'closed' },
    { ending: orderExpired(), reason: 'expired' },
    { ending: orderCancelled(), reason: 'cancelled' },
    { ending: orderWithdrawn(), reason: 'withdrawn' },
    { ending: orderReleased(), reason: 'released' },
    { ending: orderLeftUnpaid(), reason: 'payment-refused' },
  ])('tells the customer of an order ended by $ending.type that it ended, as $reason', async ({ ending, reason }) => {
    given(orderPlaced(), ending);

    await subscription.poll();

    expect(emails.sent()).toContainEqual(expect.objectContaining({ orderId: 'order-id', to: 'customer@example.test', reason }));
  });

  it.each([
    ['dish', orderRefusedForSoldOutDish(), { name: 'Dish' }],
    [
      'format',
      orderRefusedForSoldOutDish({ soldOut: { dishId: 'another-dish-id', variantId: 'small-id', name: 'Another dish', variant: 'Small' } }),
      { name: 'Another dish', variant: 'Small' },
    ],
  ])('tells the customer of an order refused for a sold-out %s what ran out', async (_, refusal, soldOut) => {
    given(orderPlaced(), refusal);

    await subscription.poll();

    expect(emails.sent()).toContainEqual(expect.objectContaining({ orderId: 'order-id', to: 'customer@example.test', reason: 'sold-out', soldOut }));
  });

  it('tells the customer of an order not placed that it ended, at the address it records', async () => {
    given(orderNotPlaced({ customerEmail: 'marie@example.test' }));

    await subscription.poll();

    expect(emails.sent()).toEqual([{
      orderId: 'order-id',
      to: 'marie@example.test',
      stall: { name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' },
      date: '2026-11-21',
      reason: 'not-placed',
      statusPage: 'https://chez-marie.marketmiam.test/commande/market-id/2026-11-21/order-id',
      privacyPolicy: 'https://chez-marie.marketmiam.test/confidentialite',
    }]);
  });

  it('emails nothing for an order not placed once its day was over, which records no address', async () => {
    given(orderNotPlaced({ customerEmail: undefined }));

    await expect(subscription.poll()).resolves.toBeUndefined();
    expect(emails.sent()).toEqual([]);
  });

  it.each([
    { order: 'refused', history: [orderPlaced({ customerEmail: SHREDDED }), orderRefusedForSoldOutDish()] },
    { order: 'not placed', history: [orderNotPlaced({ customerEmail: SHREDDED })] },
  ])('emails nothing that an order $order ended once the customer’s address can no longer be read', async ({ history }) => {
    given(...history);

    await expect(subscription.poll()).resolves.toBeUndefined();
    expect(emails.sent()).toEqual([]);
  });

  it('emails the customer once that the stall received the order and once that it ended, both handled twice', async () => {
    given(orderPlaced(), orderRefusedForSoldOutDish());

    await subscription.poll();
    await processorSubscription(store, emailsCustomers, new InMemoryCheckpoint('emails-customers')).poll();

    expect(emails.sent()).toHaveLength(2);
  });

  it('tells the customer of an order paid its code, at the address it was placed with', async () => {
    given(orderPlaced({ customerEmail: 'marie@example.test' }), orderAccepted(), paymentTaken({ code: '654321' }));

    await subscription.poll();

    expect(emails.sent()).toContainEqual({
      orderId: 'order-id',
      to: 'marie@example.test',
      stall: { name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' },
      date: '2026-11-21',
      code: '654321',
      statusPage: 'https://chez-marie.marketmiam.test/commande/market-id/2026-11-21/order-id',
      privacyPolicy: 'https://chez-marie.marketmiam.test/confidentialite',
    });
  });

  it.each([
    { unreadable: 'address', history: [orderPlaced({ customerEmail: SHREDDED }), orderAccepted(), paymentTaken()] },
    { unreadable: 'code', history: [orderPlaced(), orderAccepted(), paymentTaken({ code: SHREDDED })] },
  ])('emails no code for an order paid once its $unreadable can no longer be read', async ({ history }) => {
    given(...history);

    await expect(subscription.poll()).resolves.toBeUndefined();
    expect(emails.sent().filter((email) => 'code' in email)).toEqual([]);
  });

  it('tells the customer of an order handed over without its code, at the address it was placed with', async () => {
    given(orderPlaced({ customerEmail: 'marie@example.test' }), orderAccepted(), paymentTaken(), orderCollectedWithoutCode());

    await subscription.poll();

    expect(emails.sent('order-handed-over-without-code')).toEqual([{
      orderId: 'order-id',
      to: 'marie@example.test',
      stall: { name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' },
      date: '2026-11-21',
      statusPage: 'https://chez-marie.marketmiam.test/commande/market-id/2026-11-21/order-id',
      privacyPolicy: 'https://chez-marie.marketmiam.test/confidentialite',
    }]);
  });

  it('issues a receipt to the customer of an order collected with its code: its seller, number, lines, total and VAT', async () => {
    sellers.identify({
      vendorId: 'vendor-id',
      legalName: 'Marie Dupont EI',
      address: '12 rue des Halles, 75001 Paris',
      siret: '12345678900012',
      vatNumber: 'FR12123456789',
    });
    given(
      orderPlaced({
        customerEmail: 'marie@example.test',
        number: 3,
        placedAt: '2026-11-21T11:42:00.000Z',
        lines: [{ dishId: 'dish-a', name: 'Dish', quantity: 2, unitPrice: 1100, vatBasisPoints: 1000 }],
      }),
      orderAccepted(),
      paymentTaken(),
      orderCollected(),
    );

    await subscription.poll();

    expect(emails.sent('receipt-issued')).toEqual([{
      orderId: 'order-id',
      to: 'marie@example.test',
      stall: { name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' },
      date: '2026-11-21',
      statusPage: 'https://chez-marie.marketmiam.test/commande/market-id/2026-11-21/order-id',
      privacyPolicy: 'https://chez-marie.marketmiam.test/confidentialite',
      seller: { legalName: 'Marie Dupont EI', address: '12 rue des Halles, 75001 Paris', siret: '12345678900012', vatNumber: 'FR12123456789' },
      receipt: {
        number: 3,
        placedAt: '2026-11-21T11:42:00.000Z',
        lines: [{ name: 'Dish', quantity: 2, unitPrice: 1100, total: 2200 }],
        total: 2200,
        vat: { kind: 'by-rate', rates: [{ vatBasisPoints: 1000, ttc: 2200, vat: 200, ht: 2000 }] },
      },
    }]);
  });

  it.each([
    { ended: 'handed over without its code', ending: orderCollectedWithoutCode(), beside: 'order-handed-over-without-code' },
    { ended: 'not collected at the day’s end', ending: orderNotCollected(), beside: 'order-left-uncollected' },
  ])('issues a receipt for an order $ended too, beside that ending’s own email', async ({ ending, beside }) => {
    sellers.identify({ vendorId: 'vendor-id', legalName: 'Marie Dupont EI', address: '12 rue des Halles, 75001 Paris', siret: '12345678900012' });
    given(orderPlaced({ number: 3 }), orderAccepted(), paymentTaken(), ending);

    await subscription.poll();

    expect(emails.sent('receipt-issued')).toEqual([expect.objectContaining({ orderId: 'order-id', receipt: expect.objectContaining({ number: 3 }) })]);
    expect(emails.sent(beside)).toHaveLength(1);
  });

  it('issues no receipt for a seller whose identity is gone, the order’s other emails still sent', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), orderCollectedWithoutCode());

    await subscription.poll();

    expect(emails.sent('receipt-issued')).toEqual([]);
    expect(emails.sent('order-handed-over-without-code')).toHaveLength(1);
  });

  it.each([
    { ended: 'collected with its code', ending: orderCollected() },
    { ended: 'handed over without its code', ending: orderCollectedWithoutCode() },
    { ended: 'not collected at the day’s end', ending: orderNotCollected() },
  ])('issues no receipt for an order $ended once the customer’s address can no longer be read', async ({ ending }) => {
    sellers.identify({ vendorId: 'vendor-id', legalName: 'Marie Dupont EI', address: '12 rue des Halles, 75001 Paris', siret: '12345678900012' });
    given(orderPlaced({ customerEmail: SHREDDED }), orderAccepted(), paymentTaken(), ending);

    await expect(subscription.poll()).resolves.toBeUndefined();
    expect(emails.sent('receipt-issued')).toEqual([]);
  });

  it('tells the customer of an order left uncollected that its stall recorded no hand-over, at the address it was placed with', async () => {
    given(orderPlaced({ customerEmail: 'marie@example.test' }), orderAccepted(), paymentTaken(), orderNotCollected());

    await subscription.poll();

    expect(emails.sent('order-left-uncollected')).toEqual([{
      orderId: 'order-id',
      to: 'marie@example.test',
      stall: { name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' },
      date: '2026-11-21',
      statusPage: 'https://chez-marie.marketmiam.test/commande/market-id/2026-11-21/order-id',
      privacyPolicy: 'https://chez-marie.marketmiam.test/confidentialite',
    }]);
  });

  it.each([
    { kind: 'order-handed-over-without-code', after: orderCollectedWithoutCode() },
    { kind: 'order-left-uncollected', after: orderNotCollected() },
    { kind: 'order-refunded', after: paymentRefunded({ amount: 1850 }) },
    { kind: 'refund-made', after: paymentRefunded({ amount: 450 }) },
  ])('emails nothing of kind $kind once the customer’s address can no longer be read', async ({ kind, after }) => {
    given(orderPlaced({ customerEmail: SHREDDED }), orderAccepted(), paymentTaken(), after);

    await expect(subscription.poll()).resolves.toBeUndefined();
    expect(emails.sent(kind)).toEqual([]);
  });

  it('tells the customer of an order refunded in full before its collection how much went back to their card', async () => {
    given(orderPlaced({ customerEmail: 'marie@example.test' }), orderAccepted(), paymentTaken(), paymentRefunded({ refundId: 're_full', amount: 1850 }), orderRefundedInFull());

    await subscription.poll();

    expect(emails.sent('order-refunded')).toEqual([{
      orderId: 'order-id',
      to: 'marie@example.test',
      stall: { name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' },
      date: '2026-11-21',
      statusPage: 'https://chez-marie.marketmiam.test/commande/market-id/2026-11-21/order-id',
      privacyPolicy: 'https://chez-marie.marketmiam.test/confidentialite',
      refundId: 're_full',
      amount: 1850,
    }]);
  });

  it('tells the customer of a refund in part before collection how much went back to their card', async () => {
    given(orderPlaced({ customerEmail: 'marie@example.test' }), orderAccepted(), paymentTaken(), paymentRefunded({ refundId: 're_part', amount: 450 }));

    await subscription.poll();

    expect(emails.sent('refund-made')).toEqual([{
      orderId: 'order-id',
      to: 'marie@example.test',
      stall: { name: 'Chez Marie', market: 'Marché de Belleville', replyTo: 'contact@chezmarie.test' },
      date: '2026-11-21',
      statusPage: 'https://chez-marie.marketmiam.test/commande/market-id/2026-11-21/order-id',
      privacyPolicy: 'https://chez-marie.marketmiam.test/confidentialite',
      refundId: 're_part',
      amount: 450,
    }]);
  });

  it('tells the customer of an order forfeited by its vendor, once its refund goes through, that it was refunded', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), orderForfeitedByVendor(), paymentRefunded({ refundId: 're_forfeited', amount: 1850 }));

    await subscription.poll();

    expect(emails.sent('order-refunded')).toEqual([expect.objectContaining({ refundId: 're_forfeited' })]);
  });

  it('tells the customer of a payment its vendor captured by hand, once refunded, that the order was refunded', async () => {
    given(orderPlaced(), paymentCapturedByHand(), orderCapturedByHand(), paymentRefunded({ refundId: 're_captured', amount: 1850 }));

    await subscription.poll();

    expect(emails.sent('order-refunded')).toEqual([expect.objectContaining({ refundId: 're_captured' })]);
  });

  it('tells the customer of a refund in full after collection how much went back to their card, the order still collected', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), orderCollected(), paymentRefunded({ refundId: 're_after', amount: 1850 }));

    await subscription.poll();

    expect(emails.sent('refund-made')).toEqual([expect.objectContaining({ refundId: 're_after', amount: 1850 })]);
  });

  it('emails the customer once for each refund of an order, each handled twice', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), paymentRefunded({ refundId: 're_first', amount: 450 }), paymentRefunded({ refundId: 're_second', amount: 300 }));

    await subscription.poll();
    await processorSubscription(store, emailsCustomers, new InMemoryCheckpoint('emails-customers')).poll();

    expect(emails.sent('refund-made')).toEqual([expect.objectContaining({ refundId: 're_first' }), expect.objectContaining({ refundId: 're_second' })]);
  });

  it('tells the customer of refunds in part adding up to the whole that the last one refunded the order, with its own amount', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken({ amount: 1850 }), paymentRefunded({ refundId: 're_first', amount: 450 }), paymentRefunded({ refundId: 're_last', amount: 1400 }), orderRefundedInFull());

    await subscription.poll();

    expect(emails.sent('refund-made')).toEqual([expect.objectContaining({ refundId: 're_first', amount: 450 })]);
    expect(emails.sent('order-refunded')).toEqual([expect.objectContaining({ refundId: 're_last', amount: 1400 })]);
  });

  it('emails the customer once for each refund ending an order, the one that failed and the one made again', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), orderForfeitedByVendor(), paymentRefunded({ refundId: 're_failed' }), refundFailed({ refundId: 're_failed' }), paymentRefunded({ refundId: 're_again' }));

    await subscription.poll();

    expect(emails.sent('order-refunded')).toEqual([expect.objectContaining({ refundId: 're_failed' }), expect.objectContaining({ refundId: 're_again' })]);
  });

  it('emails nothing of a refund of a payment captured by hand on an order not placed', async () => {
    given(orderNotPlaced(), paymentCapturedByHand(), paymentRefunded());

    await expect(subscription.poll()).resolves.toBeUndefined();
    expect(emails.sent('order-refunded')).toEqual([]);
    expect(emails.sent('refund-made')).toEqual([]);
  });
});
