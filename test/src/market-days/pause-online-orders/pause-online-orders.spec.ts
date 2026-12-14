import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { MarketDays } from '@market-miam/market-days';
import { Clock } from '@market-miam/common';
import { marketDayHarness } from '../market-day-harness';
import { TODAY } from '../set-market-day-menu/test-data';

class PauseOnlineOrders {
  constructor(
    readonly vendorId: string,
    readonly marketId: string,
    readonly date: string,
    readonly minutes?: number,
  ) {}
}

class PauseOnlineOrdersHandler {
  constructor(
    private readonly marketDays: MarketDays,
    private readonly clock: Clock,
  ) {}

  async execute(_command: PauseOnlineOrders): Promise<void> {
    return;
  }
}

describe('Pause Online Orders', () => {
  let store: InMemoryEventStore;
  let pause: (date: string, minutes?: number) => Promise<void>;

  beforeEach(() => {
    const { marketDays, clock, ...harness } = marketDayHarness();
    store = harness.store;
    pause = (date, minutes) =>
      new PauseOnlineOrdersHandler(marketDays, clock).execute(new PauseOnlineOrders('vendor-1', 'market-1', date, minutes));
  });

  it('pauses online orders for the minutes given, recording when the pause ends', async () => {
    await pause(TODAY, 20);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'OnlineOrdersPaused',
        payload: { marketId: 'market-1', date: TODAY, time: '11:00', until: '11:20' },
      }),
    ]);
  });
});
