import { Instant } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { DishId, OrderBooks, VendorMarketDay } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { orderBookStream, orderPlaced, orderRefusedByClosing } from '../order-events';

class RefuseOrdersForSoldOutDish {
  constructor(
    readonly day: VendorMarketDay,
    readonly dish: DishId,
    readonly soldOutAt: Instant,
  ) {}
}

class RefuseOrdersForSoldOutDishHandler {
  constructor(readonly orderBooks: OrderBooks) {}

  execute(command: RefuseOrdersForSoldOutDish): Promise<void> {
    return Promise.resolve(void command);
  }
}

const orderRefusedForSoldOutDish = (overrides: { orderId?: string; paymentId?: string; refusedAt?: string } = {}): DomainEvent => ({
  type: 'OrderRefusedForSoldOutDish',
  payload: orderRefusedByClosing(overrides).payload,
  version: 1,
});

describe('Refuse Orders For Sold Out Dish', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const soldOutAt = (dishId: string, soldOutAt: string) =>
    new RefuseOrdersForSoldOutDishHandler(new OrderBooks(new VendorScopedEvents(store))).execute(
      new RefuseOrdersForSoldOutDish(
        VendorMarketDay.from({ vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21' }),
        new DishId(dishId),
        new Instant(soldOutAt),
      ),
    );

  it('refuses the order awaiting an answer that contains the dish, and leaves another customer’s order without it waiting', async () => {
    given(
      orderPlaced(),
      orderPlaced({
        orderId: 'second-order-id',
        paymentId: 'pi_test_2',
        number: 2,
        customerEmail: 'second-customer@example.test',
        lines: [{ dishId: 'another-dish-id', variantId: 'small-id', name: 'Another dish', variant: 'Small', quantity: 1, unitPrice: 900 }],
      }),
    );

    await soldOutAt('dish-id', '2026-11-21T11:45:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderRefusedForSoldOutDish({ refusedAt: '2026-11-21T11:45:00.000Z' }) }),
    ]);
  });
});
