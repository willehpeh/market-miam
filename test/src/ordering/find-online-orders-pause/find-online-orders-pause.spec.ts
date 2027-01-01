import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { FindOnlineOrdersPause, FindOnlineOrdersPauseHandler, OnlineOrdersPauses } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { pausedUntil, pausedUntilResumed, pauseStream, resumed } from '../pause-events';

describe('Find Online Orders Pause', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(pauseStream(), history, { vendorId: 'vendor-id' });

  const pauseAt = (now: string) =>
    new FindOnlineOrdersPauseHandler(new OnlineOrdersPauses(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new FindOnlineOrdersPause('vendor-id', 'market-id', '2026-11-21'));

  it('answers a timed pause with the instant it ends', async () => {
    given(pausedUntil('2026-11-21T10:20:00.000Z'));

    expect(await pauseAt('2026-11-21T10:10:00.000Z')).toEqual({ kind: 'timed', since: '2026-11-21T10:00:00.000Z', until: '2026-11-21T10:20:00.000Z' });
  });

  it('answers a pause until resumed', async () => {
    given(pausedUntilResumed());

    expect(await pauseAt('2026-11-21T10:10:00.000Z')).toEqual({ kind: 'until-resumed', since: '2026-11-21T10:00:00.000Z' });
  });

  it.each([
    ['a timed pause', pausedUntil('2026-11-21T10:20:00.000Z')],
    ['a pause until resumed', pausedUntilResumed()],
  ])('answers %s with the instant it was set', async (_, paused) => {
    given(paused);

    expect(await pauseAt('2026-11-21T10:10:00.000Z')).toMatchObject({ since: '2026-11-21T10:00:00.000Z' });
  });

  it('answers no pause once a timed pause has run out', async () => {
    given(pausedUntil('2026-11-21T10:20:00.000Z'));

    expect(await pauseAt('2026-11-21T10:20:00.000Z')).toEqual({ kind: 'none' });
  });

  it('answers no pause on a day never paused', async () => {
    expect(await pauseAt('2026-11-21T10:10:00.000Z')).toEqual({ kind: 'none' });
  });

  it('answers no pause after a resume', async () => {
    given(pausedUntilResumed(), resumed());

    expect(await pauseAt('2026-11-21T10:10:00.000Z')).toEqual({ kind: 'none' });
  });
});
