import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { EnterCode, EnterCodeHandler, MalformedCollectionCodeError, OrderBooks } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { disputeWon, orderAccepted, orderBookStream, orderCollected, orderCollectedWithoutCode, orderDisputed, orderForfeitedByVendor, orderNotCollected, orderPlaced, orderRefundedInFull, paymentDisputed, paymentRefunded, paymentTaken, refundFailed, wrongCodeAlarmTripped, unmatchedCodeEntered } from '../order-events';

describe('Enter Code', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const lines = [
    { name: 'Dish', quantity: 2, dishId: 'dish-id' },
    { name: 'Another dish · Small', quantity: 1, dishId: 'another-dish-id', variantId: 'small-id' },
  ];

  const paidOrder = (orderId: string, code: string, number = 1): DomainEvent[] =>
    [orderPlaced({ orderId, number }), orderAccepted({ orderId }), paymentTaken({ orderId, code })];

  const enterAt = (now: string, code: string) =>
    new EnterCodeHandler(new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new EnterCode('vendor-id', 'market-id', '2026-11-21', code));

  it('collects the paid order whose code the vendor enters, answering its number and lines as the list words them', async () => {
    given(...paidOrder('order-id', '123456'), ...paidOrder('another-order-id', '654321', 2));

    const entry = await enterAt('2026-11-21T11:50:00.000Z', '654321');

    expect(entry).toEqual({
      outcome: 'collected',
      order: { number: 2, lines },
    });
    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderCollected({ orderId: 'another-order-id', collectedAt: '2026-11-21T11:50:00.000Z' }) }),
    ]);
  });

  it('answers the first name the customer gave with the order collected', async () => {
    given(orderPlaced({ customerName: 'Léa' }), orderAccepted(), paymentTaken({ code: '123456' }));

    const entry = await enterAt('2026-11-21T11:50:00.000Z', '123456');

    expect(entry).toMatchObject({ outcome: 'collected', order: { customerName: 'Léa' } });
  });

  it('records a code matching no paid order, answering that it matched none', async () => {
    given(...paidOrder('order-id', '123456'));

    const entry = enterAt('2026-11-21T11:50:00.000Z', '654321');

    await expect(entry).resolves.toEqual({ outcome: 'unmatched' });
    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...unmatchedCodeEntered({ enteredAt: '2026-11-21T11:50:00.000Z' }) }),
    ]);
  });

  it('trips the wrong-code alarm with the eighth code of the day matching no paid order', async () => {
    given(...paidOrder('order-id', '123456'), ...Array.from({ length: 7 }, () => unmatchedCodeEntered()));

    await enterAt('2026-11-21T11:50:00.000Z', '654321');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...unmatchedCodeEntered({ enteredAt: '2026-11-21T11:50:00.000Z' }) }),
      expect.objectContaining({ streamId: orderBookStream(), ...wrongCodeAlarmTripped({ trippedAt: '2026-11-21T11:50:00.000Z' }) }),
    ]);
  });

  it('trips no second alarm with a ninth code matching no paid order', async () => {
    given(...paidOrder('order-id', '123456'), ...Array.from({ length: 8 }, () => unmatchedCodeEntered()), wrongCodeAlarmTripped());

    await enterAt('2026-11-21T11:55:00.000Z', '654321');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...unmatchedCodeEntered({ enteredAt: '2026-11-21T11:55:00.000Z' }) }),
    ]);
  });

  it('counts no code that matched an order towards the alarm', async () => {
    given(...paidOrder('order-id', '123456'), orderCollected(), ...Array.from({ length: 6 }, () => unmatchedCodeEntered()));

    await enterAt('2026-11-21T11:55:00.000Z', '654321');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...unmatchedCodeEntered({ enteredAt: '2026-11-21T11:55:00.000Z' }) }),
    ]);
  });

  it.each([
    ['with its code', orderCollected()],
    ['without it', orderCollectedWithoutCode()],
  ])('answers that the code’s order was already collected %s, with its number and lines, recording nothing', async (_way, collection) => {
    given(...paidOrder('order-id', '123456'), collection);

    const entry = await enterAt('2026-11-21T11:55:00.000Z', '123456');

    expect(entry).toEqual({ outcome: 'already-collected', order: { number: 1, lines } });
    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    ['of five digits', '12345'],
    ['of seven digits', '1234567'],
    ['with a letter', '12a456'],
  ])('refuses a code %s, recording nothing', async (_shape, code) => {
    given(...paidOrder('order-id', '123456'));

    await expect(enterAt('2026-11-21T11:50:00.000Z', code)).rejects.toThrow(MalformedCollectionCodeError);

    expect(store.newEvents()).toEqual([]);
  });

  it('collects a no-show whose code the vendor enters late', async () => {
    given(...paidOrder('order-id', '123456'), orderNotCollected());

    const entry = await enterAt('2026-11-21T13:20:00.000Z', '123456');

    expect(entry).toEqual({ outcome: 'collected', order: { number: 1, lines } });
    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderCollected({ collectedAt: '2026-11-21T13:20:00.000Z' }) }),
    ]);
  });

  it('answers that a forfeited order’s code is forfeited, with its number and lines, recording nothing', async () => {
    given(...paidOrder('order-id', '123456'), orderForfeitedByVendor());

    const entry = enterAt('2026-11-21T13:20:00.000Z', '123456');

    await expect(entry).resolves.toEqual({ outcome: 'forfeited', order: { number: 1, lines } });
    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    ['in one refund', [paymentRefunded(), orderRefundedInFull()]],
    ['in two parts reaching its amount', [paymentRefunded({ refundId: 're_test_1', amount: 500 }), paymentRefunded({ refundId: 're_test_2', amount: 1350 }), orderRefundedInFull()]],
    ['after it was not collected', [orderNotCollected(), paymentRefunded(), orderRefundedInFull()]],
    ['by a refund that then failed', [paymentRefunded(), orderRefundedInFull(), refundFailed()]],
  ])('answers that the code’s order was refunded in full %s, with its number and lines, recording nothing', async (_, refunds) => {
    given(...paidOrder('order-id', '123456'), ...refunds);

    const entry = enterAt('2026-11-21T13:20:00.000Z', '123456');

    await expect(entry).resolves.toEqual({ outcome: 'refunded', order: { number: 1, lines } });
    expect(store.newEvents()).toEqual([]);
  });

  it('collects an order refunded in part', async () => {
    given(...paidOrder('order-id', '123456'), paymentRefunded({ amount: 500 }));

    const entry = await enterAt('2026-11-21T11:50:00.000Z', '123456');

    expect(entry).toEqual({ outcome: 'collected', order: { number: 1, lines } });
    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderCollected({ collectedAt: '2026-11-21T11:50:00.000Z' }) }),
    ]);
  });

  it('collects an order refunded in part after a refund that failed', async () => {
    given(
      ...paidOrder('order-id', '123456'),
      paymentRefunded({ refundId: 're_test_1', amount: 500 }),
      refundFailed({ refundId: 're_test_1', amount: 500 }),
      paymentRefunded({ refundId: 're_test_2', amount: 1350 }),
    );

    const entry = await enterAt('2026-11-21T11:50:00.000Z', '123456');

    expect(entry).toEqual({ outcome: 'collected', order: { number: 1, lines } });
    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderCollected({ collectedAt: '2026-11-21T11:50:00.000Z' }) }),
    ]);
  });

  it.each([
    ['still open', [paymentDisputed(), orderDisputed()]],
    ['since won', [paymentDisputed(), orderDisputed(), disputeWon()]],
  ])('answers that the code’s order was disputed before collection, the dispute %s, with its number and lines, recording nothing', async (_, dispute) => {
    given(...paidOrder('order-id', '123456'), ...dispute);

    const entry = enterAt('2026-11-21T11:50:00.000Z', '123456');

    await expect(entry).resolves.toEqual({ outcome: 'disputed', order: { number: 1, lines } });
    expect(store.newEvents()).toEqual([]);
  });
});
