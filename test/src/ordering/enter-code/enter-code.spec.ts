import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { EnterCode, EnterCodeHandler, OrderBooks, OrderId } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { orderAccepted, orderBookStream, orderCollected, orderPlaced, paymentTaken } from '../order-events';

type UnmatchedCodeEntered = DomainEvent<'UnmatchedCodeEntered', {
  vendorId: string;
  marketId: string;
  date: string;
  enteredAt: string;
}>;

const unmatchedCodeEntered = (enteredAt: string): UnmatchedCodeEntered => {
  const { vendorId, marketId, date } = orderPlaced().payload;
  return { type: 'UnmatchedCodeEntered', payload: { vendorId, marketId, date, enteredAt }, version: 1 };
};

describe('Enter Code', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const paidOrder = (orderId: string, number: number, code: string): DomainEvent[] =>
    [orderPlaced({ orderId, number }), orderAccepted({ orderId }), paymentTaken({ orderId, code })];

  const enterAt = (now: string, code: string) =>
    new EnterCodeHandler(new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new EnterCode('vendor-id', 'market-id', '2026-11-21', code));

  it('collects the paid order whose code the vendor enters', async () => {
    given(...paidOrder('order-id', 1, '123456'), ...paidOrder('another-order-id', 2, '654321'));

    const entry = await enterAt('2026-11-21T11:50:00.000Z', '654321');

    expect(entry).toEqual({ outcome: 'collected', orderId: new OrderId('another-order-id') });
    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderCollected({ orderId: 'another-order-id', collectedAt: '2026-11-21T11:50:00.000Z' }) }),
    ]);
  });

  it('records a code matching no paid order, answering that it matched none', async () => {
    given(...paidOrder('order-id', 1, '123456'));

    const entry = enterAt('2026-11-21T11:50:00.000Z', '654321');

    await expect(entry).resolves.toEqual({ outcome: 'unmatched' });
    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...unmatchedCodeEntered('2026-11-21T11:50:00.000Z') }),
    ]);
  });
});
