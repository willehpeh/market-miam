import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { MarketDays } from '@market-miam/market-days';
import { Clock } from '@market-miam/common';
import { marketDayHarness } from '../market-day-harness';
import { paused } from '../market-day-events';
import { TODAY } from '../set-market-day-menu/test-data';

class ResumeOnlineOrders {
  constructor(
    readonly vendorId: string,
    readonly marketId: string,
    readonly date: string,
  ) {}
}

class ResumeOnlineOrdersHandler {
  constructor(
    private readonly marketDays: MarketDays,
    private readonly clock: Clock,
  ) {}

  async execute(_command: ResumeOnlineOrders): Promise<void> {
    return;
  }
}

describe('Resume Online Orders', () => {
  let store: InMemoryEventStore;
  let given: (date: string, ...history: DomainEvent[]) => void;
  let resume: (date: string) => Promise<void>;

  beforeEach(() => {
    const { marketDays, clock, ...harness } = marketDayHarness();
    ({ store, given } = harness);
    resume = (date) =>
      new ResumeOnlineOrdersHandler(marketDays, clock).execute(new ResumeOnlineOrders('vendor-1', 'market-1', date));
  });

  it('resumes online orders on a paused day', async () => {
    given(TODAY, paused(TODAY, undefined, '10:50'));

    await resume(TODAY);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'OnlineOrdersResumed',
        payload: { marketId: 'market-1', date: TODAY, time: '11:00' },
      }),
    ]);
  });
});
