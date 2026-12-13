import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { HandOverWithoutCode, HandOverWithoutCodeHandler, OrderBooks, OrderCollectedWithoutCode } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { orderAccepted, orderBookStream, orderPlaced, paymentTaken } from '../order-events';

const orderCollectedWithoutCode = (collectedAt: string): OrderCollectedWithoutCode => {
  const { vendorId, orderId, marketId, date } = orderPlaced().payload;
  return { type: 'OrderCollectedWithoutCode', payload: { vendorId, orderId, marketId, date, collectedAt }, version: 1 };
};

describe('Hand Over Without Code', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const handOverAt = (now: string, orderId = 'order-id') =>
    new HandOverWithoutCodeHandler(new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new HandOverWithoutCode('vendor-id', 'market-id', '2026-11-21', orderId));

  it('records a paid order collected without its code', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken());

    await handOverAt('2026-11-21T11:50:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderCollectedWithoutCode('2026-11-21T11:50:00.000Z') }),
    ]);
  });
});
