import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { OnlineOrdersPaused, OnlineOrdersPauses, OnlineOrdersResumed, ResumeOnlineOrders, ResumeOnlineOrdersHandler } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';

describe('Resume Online Orders', () => {
  const STREAM = 'ordering-online-orders-pause/vendor-id/market-id/2026-11-21';
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(STREAM, history, { vendorId: 'vendor-id' });

  const pausedUntilResumed = (): OnlineOrdersPaused => ({
    type: 'OnlineOrdersPaused',
    payload: { marketId: 'market-id', date: '2026-11-21', pausedAt: '2026-11-21T10:00:00.000Z' },
    version: 1,
  });

  const pausedUntil = (until: string): OnlineOrdersPaused => ({
    type: 'OnlineOrdersPaused',
    payload: { marketId: 'market-id', date: '2026-11-21', pausedAt: '2026-11-21T10:00:00.000Z', until },
    version: 1,
  });

  const resumed = (): OnlineOrdersResumed => ({
    type: 'OnlineOrdersResumed',
    payload: { marketId: 'market-id', date: '2026-11-21', resumedAt: '2026-11-21T10:05:00.000Z' },
    version: 1,
  });

  const resumeAt = (now: string) =>
    new ResumeOnlineOrdersHandler(new OnlineOrdersPauses(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new ResumeOnlineOrders('vendor-id', 'market-id', '2026-11-21'));

  it('resumes online orders on a paused day', async () => {
    given(pausedUntilResumed());

    await resumeAt('2026-11-21T10:10:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: STREAM,
        type: 'OnlineOrdersResumed',
        payload: { marketId: 'market-id', date: '2026-11-21', resumedAt: '2026-11-21T10:10:00.000Z' },
        metadata: expect.objectContaining({ vendorId: 'vendor-id' }),
      }),
    ]);
  });

  it('records nothing for a day never paused', async () => {
    await resumeAt('2026-11-21T10:10:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing for a day resumed already', async () => {
    given(pausedUntilResumed(), resumed());

    await resumeAt('2026-11-21T10:10:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing for a day whose timed pause has run out', async () => {
    given(pausedUntil('2026-11-21T10:10:00.000Z'));

    await resumeAt('2026-11-21T10:10:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });
});
