import { InMemoryCheckpoint, InMemoryEventStore, PollingSubscription } from '@market-miam/event-sourcing';
import { MarketDayClosed, MarketDayReopened } from '@market-miam/market-days';
import { ForwardsMarketDayClosures } from '@market-miam/market-days-to-ordering';
import { OrderBooks, RecordDayClosedByHand, RecordDayClosedByHandHandler, RecordDayReopened, RecordDayReopenedHandler } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { FakeCommandGateway } from '../fake-command-gateway';
import { dayClosedByHand, dayReopened, orderBookStream, orderPlaced, orderRefusedByClosing } from '../ordering/order-events';

const marketDayStream = ['market-day', 'vendor-id', 'market-id', '2026-11-21'].join('/');

const marketDayClosed = (time: string): MarketDayClosed =>
  ({ type: 'MarketDayClosed', payload: { marketId: 'market-id', date: '2026-11-21', time }, version: 1 });

const marketDayReopened = (time: string): MarketDayReopened =>
  ({ type: 'MarketDayReopened', payload: { marketId: 'market-id', date: '2026-11-21', time }, version: 1 });

describe('Market Days to Ordering', () => {
  let store: InMemoryEventStore;
  let subscription: PollingSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    const orderBooks = new OrderBooks(new VendorScopedEvents(store));
    const commands = new FakeCommandGateway()
      .handling(RecordDayClosedByHand, new RecordDayClosedByHandHandler(orderBooks))
      .handling(RecordDayReopened, new RecordDayReopenedHandler(orderBooks));
    subscription = new PollingSubscription(
      store,
      new ForwardsMarketDayClosures(commands),
      new InMemoryCheckpoint('forwards-market-day-closures'),
    );
  });

  it('a market day its vendor closes refuses that day’s orders awaiting an answer, at the close’s local time read in Paris', async () => {
    store.seedWith(orderBookStream(), [orderPlaced()], { vendorId: 'vendor-id' });
    store.seedWith(marketDayStream, [marketDayClosed('12:45')], { vendorId: 'vendor-id' });

    await subscription.poll();

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...dayClosedByHand({ closedAt: '2026-11-21T11:45:00.000Z' }) }),
      expect.objectContaining({ streamId: orderBookStream(), ...orderRefusedByClosing({ refusedAt: '2026-11-21T11:45:00.000Z' }) }),
    ]);
  });

  it('a market day its vendor reopens records the day reopened', async () => {
    store.seedWith(orderBookStream(), [orderPlaced(), dayClosedByHand(), orderRefusedByClosing()], { vendorId: 'vendor-id' });
    store.seedWith(marketDayStream, [marketDayReopened('12:50')], { vendorId: 'vendor-id' });

    await subscription.poll();

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...dayReopened({ reopenedAt: '2026-11-21T11:50:00.000Z' }) }),
    ]);
  });
});
