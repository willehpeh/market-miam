import { Instant } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { OrderBooks, RecordDayReopened, RecordDayReopenedHandler, VendorMarketDay } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { dayClosedByHand, dayReopened, orderBookStream, orderPlaced, orderRefusedByClosing } from '../order-events';

describe('Record Day Reopened', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const reopenAt = (reopenedAt: string) =>
    new RecordDayReopenedHandler(new OrderBooks(new VendorScopedEvents(store))).execute(
      new RecordDayReopened(
        VendorMarketDay.from({ vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21' }),
        new Instant(reopenedAt),
      ),
    );

  it('records the day reopened on a book closed by hand', async () => {
    given(orderPlaced(), dayClosedByHand(), orderRefusedByClosing());

    await reopenAt('2026-11-21T11:50:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...dayReopened({ reopenedAt: '2026-11-21T11:50:00.000Z' }) }),
    ]);
  });

  it.each([
    ['that is empty', []],
    ['never closed', [orderPlaced()]],
    ['already reopened', [orderPlaced(), dayClosedByHand(), orderRefusedByClosing(), dayReopened()]],
  ])('records nothing on a book %s', async (_, history) => {
    given(...history);

    await reopenAt('2026-11-21T11:50:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });
});
