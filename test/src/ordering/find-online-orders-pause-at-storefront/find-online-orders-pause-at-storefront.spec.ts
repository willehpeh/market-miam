import { Clock } from '@market-miam/common';
import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPublishedStorefronts, OnlineOrdersPauses, OnlineOrdersPauseView, PublishedStorefronts } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { pausedUntil, pauseStream } from '../pause-events';

class FindOnlineOrdersPauseAtStorefront {
  constructor(
    readonly subdomain: string,
    readonly marketId: string,
  ) {}
}

class FindOnlineOrdersPauseAtStorefrontHandler {
  constructor(
    private readonly storefronts: PublishedStorefronts,
    private readonly pauses: OnlineOrdersPauses,
    private readonly clock: Clock,
  ) {}

  async execute(query: FindOnlineOrdersPauseAtStorefront): Promise<OnlineOrdersPauseView> {
    void query;
    return { kind: 'none' };
  }
}

describe('Find Online Orders Pause At Storefront', () => {
  let store: InMemoryEventStore;
  let storefronts: InMemoryPublishedStorefronts;

  beforeEach(() => {
    store = new InMemoryEventStore();
    storefronts = new InMemoryPublishedStorefronts();
    storefronts.publishAt('acme-bakery', 'vendor-id');
  });

  const pauseAt = (now: string, subdomain = 'acme-bakery') =>
    new FindOnlineOrdersPauseAtStorefrontHandler(storefronts, new OnlineOrdersPauses(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new FindOnlineOrdersPauseAtStorefront(subdomain, 'market-id'));

  it('answers today’s pause at the market, for the vendor publishing at the subdomain', async () => {
    store.seedWith(pauseStream(), [pausedUntil('2026-11-21T10:20:00.000Z')], { vendorId: 'vendor-id' });

    expect(await pauseAt('2026-11-21T10:10:00.000Z')).toEqual({ kind: 'timed', until: '2026-11-21T10:20:00.000Z' });
  });
});
