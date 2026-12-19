import { Clock } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { OnlineOrdersPauses } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { pausedUntil, pauseStream } from '../pause-events';

type OnlineOrdersPauseView =
  | { kind: 'timed'; until: string }
  | { kind: 'until-resumed' }
  | { kind: 'none' };

class FindOnlineOrdersPause {
  constructor(
    readonly vendorId: string,
    readonly marketId: string,
    readonly date: string,
  ) {}
}

class FindOnlineOrdersPauseHandler {
  constructor(
    private readonly pauses: OnlineOrdersPauses,
    private readonly clock: Clock,
  ) {}

  async execute(query: FindOnlineOrdersPause): Promise<OnlineOrdersPauseView> {
    void query;
    return { kind: 'none' };
  }
}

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

    expect(await pauseAt('2026-11-21T10:10:00.000Z')).toEqual({ kind: 'timed', until: '2026-11-21T10:20:00.000Z' });
  });
});
