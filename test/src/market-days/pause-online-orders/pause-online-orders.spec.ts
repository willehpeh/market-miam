import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { InvalidPauseDurationError, MarketDayNotTodayError } from '@market-miam/market-days';
import { marketDayHarness } from '../market-day-harness';
import { LAST_SATURDAY, SATURDAY, TODAY } from '../set-market-day-menu/test-data';

describe('Pause Online Orders', () => {
  let store: InMemoryEventStore;
  let pause: (date: string, minutes?: number) => Promise<void>;

  beforeEach(() => {
    ({ store, pause } = marketDayHarness());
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

  it('pauses online orders until resumed when given no minutes', async () => {
    await pause(TODAY);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'OnlineOrdersPaused',
        payload: { marketId: 'market-1', date: TODAY, time: '11:00' },
      }),
    ]);
  });

  it.each([
    ['of no minutes', 0],
    ['below zero', -20],
    ['holding a fraction of a minute', 20.5],
  ])('refuses a pause %s, recording nothing', async (_, minutes) => {
    await expect(pause(TODAY, minutes)).rejects.toThrow(InvalidPauseDurationError);

    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    SATURDAY,
    LAST_SATURDAY,
  ])('refuses pausing a day that is not today: %s', async (date) => {
    await expect(pause(date, 20)).rejects.toThrow(MarketDayNotTodayError);

    expect(store.newEvents()).toEqual([]);
  });
});
