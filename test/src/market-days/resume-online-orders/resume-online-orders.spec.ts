import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { MarketDayNotTodayError } from '@market-miam/market-days';
import { marketDayHarness } from '../market-day-harness';
import { paused, resumed } from '../market-day-events';
import { LAST_SATURDAY, SATURDAY, TODAY } from '../set-market-day-menu/test-data';

describe('Resume Online Orders', () => {
  let store: InMemoryEventStore;
  let given: (date: string, ...history: DomainEvent[]) => void;
  let resume: (date: string) => Promise<void>;

  beforeEach(() => {
    ({ store, given, resume } = marketDayHarness());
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

  it.each([
    ['never paused', []],
    ['resumed already', [paused(TODAY, undefined, '10:40'), resumed(TODAY, '10:50')]],
    ['whose timed pause has run out', [paused(TODAY, '10:55', '10:40')]],
  ])('takes resuming a day %s as a no-op, appending nothing', async (_, history) => {
    given(TODAY, ...history);

    await resume(TODAY);

    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    SATURDAY,
    LAST_SATURDAY,
  ])('refuses resuming a day that is not today: %s', async (date) => {
    given(date, paused(date));

    await expect(resume(date)).rejects.toThrow(MarketDayNotTodayError);

    expect(store.newEvents()).toEqual([]);
  });
});
