import { Instant } from '@market-miam/common';
import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryTradingDays, InvalidPauseLengthError, MarketDayClosedError, MarketDayEndedError, MarketDayNotTodayError, OnlineOrdersPauses, PauseForMinutes, PauseLength, PauseOnlineOrders, PauseOnlineOrdersHandler, PauseUntilResumed } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';

class PauseUntilDayEnd implements PauseLength {
  endFrom(_: Instant, dayEnd?: Instant): Instant | undefined {
    return dayEnd;
  }
}

describe('Pause Online Orders', () => {
  let store: InMemoryEventStore;
  let tradingDays: InMemoryTradingDays;

  beforeEach(() => {
    store = new InMemoryEventStore();
    tradingDays = new InMemoryTradingDays();
  });

  const pauseAt = (now: string, length: PauseLength) =>
    new PauseOnlineOrdersHandler(new OnlineOrdersPauses(new VendorScopedEvents(store)), tradingDays, clockAt('2026-11-21', now))
      .execute(new PauseOnlineOrders('vendor-id', 'market-id', '2026-11-21', length));

  it('pauses online orders for the minutes given, recording the instant the pause ends', async () => {
    await pauseAt('2026-11-21T10:00:00.000Z', new PauseForMinutes(20));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: 'ordering-online-orders-pause/vendor-id/market-id/2026-11-21',
        type: 'OnlineOrdersPaused',
        payload: {
          marketId: 'market-id',
          date: '2026-11-21',
          pausedAt: '2026-11-21T10:00:00.000Z',
          until: '2026-11-21T10:20:00.000Z',
        },
        metadata: expect.objectContaining({ vendorId: 'vendor-id' }),
      }),
    ]);
  });

  it('pauses online orders until resumed, recording no end', async () => {
    await pauseAt('2026-11-21T10:00:00.000Z', new PauseUntilResumed());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'OnlineOrdersPaused',
        payload: { marketId: 'market-id', date: '2026-11-21', pausedAt: '2026-11-21T10:00:00.000Z' },
      }),
    ]);
  });

  it('pauses online orders to the end of the day, recording the instant its market ends', async () => {
    tradingDays.endAt('2026-11-21T12:00:00.000Z');

    await pauseAt('2026-11-21T10:00:00.000Z', new PauseUntilDayEnd());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ payload: expect.objectContaining({ pausedAt: '2026-11-21T10:00:00.000Z', until: '2026-11-21T12:00:00.000Z' }) }),
    ]);
  });

  it('replaces an earlier pause with the new one', async () => {
    await pauseAt('2026-11-21T10:00:00.000Z', new PauseUntilResumed());

    await pauseAt('2026-11-21T10:05:00.000Z', new PauseForMinutes(20));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ type: 'OnlineOrdersPaused' }),
      expect.objectContaining({
        type: 'OnlineOrdersPaused',
        payload: expect.objectContaining({ pausedAt: '2026-11-21T10:05:00.000Z', until: '2026-11-21T10:25:00.000Z' }),
      }),
    ]);
  });

  it.each([0, -20, 1.5])('refuses a pause of %s minutes', (minutes) => {
    expect(() => new PauseForMinutes(minutes)).toThrow(InvalidPauseLengthError);
  });

  it('refuses to pause a day closed by hand', async () => {
    tradingDays.close();

    await expect(pauseAt('2026-11-21T10:00:00.000Z', new PauseForMinutes(20))).rejects.toThrow(MarketDayClosedError);

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses to pause a day whose market has ended', async () => {
    tradingDays.end();

    await expect(pauseAt('2026-11-21T10:00:00.000Z', new PauseForMinutes(20))).rejects.toThrow(MarketDayEndedError);

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses to pause a day that is not today', async () => {
    tradingDays.onAnotherDay();

    await expect(pauseAt('2026-11-21T10:00:00.000Z', new PauseForMinutes(20))).rejects.toThrow(MarketDayNotTodayError);

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses to pause a day not in the calendar', async () => {
    tradingDays.unschedule();

    await expect(pauseAt('2026-11-21T10:00:00.000Z', new PauseForMinutes(20))).rejects.toThrow(MarketDayNotTodayError);

    expect(store.newEvents()).toEqual([]);
  });

  it('ends a timed pause set before the market opens that many minutes after its opening, not after now', async () => {
    tradingDays.openAt('2026-11-21T07:00:00.000Z');

    await pauseAt('2026-11-21T06:00:00.000Z', new PauseForMinutes(20));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ payload: expect.objectContaining({ pausedAt: '2026-11-21T06:00:00.000Z', until: '2026-11-21T07:20:00.000Z' }) }),
    ]);
  });

  it('pauses a day whose market has not yet opened', async () => {
    tradingDays.beforeOpening();

    await pauseAt('2026-11-21T06:00:00.000Z', new PauseForMinutes(20));

    expect(store.newEvents()).toEqual([expect.objectContaining({ type: 'OnlineOrdersPaused' })]);
  });
});
