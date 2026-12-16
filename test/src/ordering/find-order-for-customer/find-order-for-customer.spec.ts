import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPublishedStorefronts, OrderBooks, PublishedStorefronts } from '@market-miam/ordering';
import { Clock } from '@market-miam/common';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { orderBookStream, orderPlaced } from '../order-events';

class FindOrderForCustomer {
  constructor(
    readonly subdomain: string,
    readonly marketId: string,
    readonly date: string,
    readonly orderId: string,
  ) {}
}

class FindOrderForCustomerHandler {
  constructor(
    private readonly storefronts: PublishedStorefronts,
    private readonly orderBooks: OrderBooks,
    private readonly clock: Clock,
  ) {}

  async execute(_query: FindOrderForCustomer): Promise<object> {
    return {};
  }
}

describe('Find Order For Customer', () => {
  let store: InMemoryEventStore;
  let storefronts: InMemoryPublishedStorefronts;

  beforeEach(() => {
    store = new InMemoryEventStore();
    storefronts = new InMemoryPublishedStorefronts();
    storefronts.publishAt('acme-bakery', 'vendor-id');
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const findAt = (now: string) =>
    new FindOrderForCustomerHandler(storefronts, new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new FindOrderForCustomer('acme-bakery', 'market-id', '2026-11-21', 'order-id'));

  it('answers an order awaiting an answer', async () => {
    given(orderPlaced());

    expect(await findAt('2026-11-21T11:45:00.000Z')).toEqual({ state: 'awaiting-answer' });
  });
});
