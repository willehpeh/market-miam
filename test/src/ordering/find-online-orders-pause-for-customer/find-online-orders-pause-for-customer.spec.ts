import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { FindOnlineOrdersPauseForCustomer, FindOnlineOrdersPauseForCustomerHandler, InMemoryPublishedStorefronts, OnlineOrdersPauses } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { pausedUntil, pauseStream } from '../pause-events';

describe('Find Online Orders Pause For Customer', () => {
  let store: InMemoryEventStore;
  let storefronts: InMemoryPublishedStorefronts;

  beforeEach(() => {
    store = new InMemoryEventStore();
    storefronts = new InMemoryPublishedStorefronts();
    storefronts.publishAt('acme-bakery', 'vendor-id');
  });

  const pauseAt = (now: string, subdomain = 'acme-bakery') =>
    new FindOnlineOrdersPauseForCustomerHandler(storefronts, new OnlineOrdersPauses(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new FindOnlineOrdersPauseForCustomer(subdomain, 'market-id'));

  it('answers today’s pause at the market, for the vendor publishing at the subdomain', async () => {
    store.seedWith(pauseStream(), [pausedUntil('2026-11-21T10:20:00.000Z')], { vendorId: 'vendor-id' });

    expect(await pauseAt('2026-11-21T10:10:00.000Z')).toEqual({ kind: 'timed', since: '2026-11-21T10:00:00.000Z', until: '2026-11-21T10:20:00.000Z' });
  });
});
