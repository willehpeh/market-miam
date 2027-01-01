import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { OnlineOrdersPauses, ResumeOnlineOrders, ResumeOnlineOrdersHandler } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { pausedUntil, pausedUntilResumed, pauseStream, resumed } from '../pause-events';

describe('Resume Online Orders', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(pauseStream(), history, { vendorId: 'vendor-id' });

  const resumeAt = (now: string) =>
    new ResumeOnlineOrdersHandler(new OnlineOrdersPauses(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new ResumeOnlineOrders('vendor-id', 'market-id', '2026-11-21'));

  it('resumes online orders on a paused day', async () => {
    given(pausedUntilResumed());

    await resumeAt('2026-11-21T10:10:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: pauseStream(),
        type: 'OnlineOrdersResumed',
        payload: { marketId: 'market-id', date: '2026-11-21', resumedAt: '2026-11-21T10:10:00.000Z' },
        metadata: expect.objectContaining({ vendorId: 'vendor-id' }),
      }),
    ]);
  });

  it('resumes a timed pause before its end, as one set ahead of the market’s opening', async () => {
    given(pausedUntil('2026-11-21T07:20:00.000Z'));

    await resumeAt('2026-11-21T06:30:00.000Z');

    expect(store.newEvents()).toEqual([expect.objectContaining({ type: 'OnlineOrdersResumed' })]);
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
