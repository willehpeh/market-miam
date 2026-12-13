import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { OrderBooks } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { orderBookStream, orderPlaced } from '../order-events';

class FindReceipt {
  constructor(readonly vendorId: string, readonly marketId: string, readonly date: string, readonly orderId: string) {}
}

class FindReceiptHandler {
  constructor(private readonly orderBooks: OrderBooks) {}

  execute(_query: FindReceipt): Promise<object> {
    return Promise.resolve({});
  }
}

describe('Find Receipt', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const findReceipt = (orderId = 'order-id') =>
    new FindReceiptHandler(new OrderBooks(new VendorScopedEvents(store))).execute(
      new FindReceipt('vendor-id', 'market-id', '2026-11-21', orderId),
    );

  it('answers the order’s lines with their TTC totals, its number and the time it was placed', async () => {
    given(orderPlaced({ number: 3, placedAt: '2026-11-21T11:42:00.000Z' }));

    expect(await findReceipt()).toMatchObject({
      number: 3,
      placedAt: '2026-11-21T11:42:00.000Z',
      lines: [
        { name: 'Dish', quantity: 2, unitPrice: 1250, total: 2500 },
        { name: 'Another dish', variant: 'Small', quantity: 1, unitPrice: 900, total: 900 },
      ],
      total: 3400,
    });
  });
});
