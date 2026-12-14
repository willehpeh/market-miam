import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InvalidPauseDurationError, MarketDayClosedError, MarketDayEndedError, MarketDayNotTodayError } from '@market-miam/market-days';
import { marketDayHarness, scheduledOn } from '../market-day-harness';
import { closed, paused } from '../market-day-events';
import { LAST_SATURDAY, SATURDAY, TODAY } from '../set-market-day-menu/test-data';

describe('Pause Online Orders', () => {
  let store: InMemoryEventStore;
  let given: (date: string, ...history: DomainEvent[]) => void;
  let givenCalendar: (...history: DomainEvent[]) => void;
  let pause: (date: string, minutes?: number) => Promise<void>;

  beforeEach(() => {
    ({ store, given, givenCalendar, pause } = marketDayHarness());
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

  it('refuses pausing a day whose market has ended', async () => {
    givenCalendar(scheduledOn({ day: 'FRI', startTime: '07:00', endTime: '10:00' }));

    await expect(pause(TODAY, 20)).rejects.toThrow(MarketDayEndedError);

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses pausing a day closed by hand', async () => {
    given(TODAY, closed(TODAY));

    await expect(pause(TODAY, 20)).rejects.toThrow(MarketDayClosedError);

    expect(store.newEvents()).toEqual([]);
  });

  it('pauses a day whose market has not yet opened', async () => {
    givenCalendar(scheduledOn({ day: 'FRI', startTime: '12:00', endTime: '14:00' }));

    await pause(TODAY, 20);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ type: 'OnlineOrdersPaused' }),
    ]);
  });

  it.each([
    ['a timed pause', paused(TODAY, '11:10', '10:50')],
    ['a pause until resumed', paused(TODAY, undefined, '10:50')],
  ])('replaces %s with the new one', async (_, earlier) => {
    given(TODAY, earlier);

    await pause(TODAY, 30);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'OnlineOrdersPaused',
        payload: { marketId: 'market-1', date: TODAY, time: '11:00', until: '11:30' },
      }),
    ]);
  });
});
