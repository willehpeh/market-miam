import { Instant } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { OrderBooks, RecordDayClosedByHand, RecordDayClosedByHandHandler, VendorMarketDay } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { dayClosedByHand, orderBookStream, orderPlaced, orderRefusedByClosing } from '../order-events';

describe('Record Day Closed By Hand', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const closeAt = (closedAt: string) =>
    new RecordDayClosedByHandHandler(new OrderBooks(new VendorScopedEvents(store))).execute(
      new RecordDayClosedByHand(
        VendorMarketDay.from({ vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21' }),
        new Instant(closedAt),
      ),
    );

  it('records the day closed by hand, then refuses each order awaiting an answer by closing', async () => {
    given(
      orderPlaced(),
      orderPlaced({ orderId: 'second-order-id', paymentId: 'pi_test_2', number: 2 }),
    );

    await closeAt('2026-11-21T11:45:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...dayClosedByHand({ closedAt: '2026-11-21T11:45:00.000Z' }) }),
      expect.objectContaining({ streamId: orderBookStream(), ...orderRefusedByClosing({ refusedAt: '2026-11-21T11:45:00.000Z' }) }),
      expect.objectContaining({
        streamId: orderBookStream(),
        ...orderRefusedByClosing({ orderId: 'second-order-id', paymentId: 'pi_test_2', refusedAt: '2026-11-21T11:45:00.000Z' }),
      }),
    ]);
  });
});
