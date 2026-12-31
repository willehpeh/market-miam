import { Instant } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { DishId, OrderBooks, RefuseOrdersForSoldOutDish, RefuseOrdersForSoldOutDishHandler, SoldOut, SoldOutDish, SoldOutVariant, VariantId, VendorMarketDay } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import {
  dayClosedByHand,
  holdReleased,
  orderAccepted,
  orderBookStream,
  orderCancelled,
  orderCapturedByHand,
  orderExpired,
  orderPlaced,
  orderRefusedByClosing,
  orderRefusedForSoldOutDish,
  orderReleased,
  orderWithdrawn,
  paymentCapturedByHand,
  paymentTaken,
} from '../order-events';

describe('Refuse Orders For Sold Out Dish', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const refuseFor = (soldOut: SoldOut, soldOutAt: string) =>
    new RefuseOrdersForSoldOutDishHandler(new OrderBooks(new VendorScopedEvents(store))).execute(
      new RefuseOrdersForSoldOutDish(
        VendorMarketDay.from({ vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21' }),
        soldOut,
        new Instant(soldOutAt),
      ),
    );

  const dishSoldOutAt = (dishId: string, soldOutAt: string) => refuseFor(new SoldOutDish(new DishId(dishId)), soldOutAt);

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

    await dishSoldOutAt('dish-id', '2026-11-21T11:45:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderRefusedForSoldOutDish({ refusedAt: '2026-11-21T11:45:00.000Z' }) }),
    ]);
  });

  it('names the dish that ran out', async () => {
    given(orderPlaced());

    await dishSoldOutAt('dish-id', '2026-11-21T11:45:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ payload: expect.objectContaining({ soldOut: { dishId: 'dish-id', name: 'Dish' } }) }),
    ]);
  });

  it.each([
    ['accepted', [orderPlaced(), orderAccepted()], '2026-11-21T11:50:00.000Z'],
    ['paid', [orderPlaced(), orderAccepted(), paymentTaken()], '2026-11-21T11:50:00.000Z'],
    ['cancelled', [orderPlaced(), orderCancelled()], '2026-11-21T11:50:00.000Z'],
    ['expired', [orderPlaced(), orderExpired()], '2026-11-21T11:58:00.000Z'],
    ['withdrawn', [orderPlaced(), orderWithdrawn()], '2026-11-21T11:50:00.000Z'],
    ['refused by closing', [orderPlaced(), dayClosedByHand(), orderRefusedByClosing()], '2026-11-21T11:50:00.000Z'],
    ['already refused for a sold-out dish', [orderPlaced(), orderRefusedForSoldOutDish()], '2026-11-21T11:50:00.000Z'],
    ['released', [orderPlaced(), holdReleased(), orderReleased()], '2026-11-21T11:50:00.000Z'],
    ['captured by hand', [orderPlaced(), paymentCapturedByHand(), orderCapturedByHand()], '2026-11-21T11:50:00.000Z'],
    ['past its answer time', [orderPlaced()], '2026-11-21T11:58:00.000Z'],
  ])('leaves an order %s as it is when one of its dishes then sells out', async (_, history, soldOut) => {
    given(...history);

    await dishSoldOutAt('dish-id', soldOut);

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses the order with the format that ran out, and leaves another customer’s order with another format of the same dish', async () => {
    given(
      orderPlaced(),
      orderPlaced({
        orderId: 'second-order-id',
        paymentId: 'pi_test_2',
        number: 2,
        customerEmail: 'second-customer@example.test',
        lines: [{ dishId: 'another-dish-id', variantId: 'large-id', name: 'Another dish', variant: 'Large', quantity: 1, unitPrice: 1400 }],
      }),
    );

    await refuseFor(new SoldOutVariant(new DishId('another-dish-id'), new VariantId('small-id')), '2026-11-21T11:45:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'OrderRefusedForSoldOutDish',
        payload: expect.objectContaining({
          orderId: 'order-id',
          soldOut: { dishId: 'another-dish-id', variantId: 'small-id', name: 'Another dish', variant: 'Small' },
        }),
      }),
    ]);
  });

  it('leaves an order placed after the dish sold out, as when the dish came back on sale in between', async () => {
    given(orderPlaced({ placedAt: '2026-11-21T11:42:00.000Z' }));

    await dishSoldOutAt('dish-id', '2026-11-21T11:30:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it('refuses an order placed at the very instant the dish sold out', async () => {
    given(orderPlaced({ placedAt: '2026-11-21T11:42:00.000Z' }));

    await dishSoldOutAt('dish-id', '2026-11-21T11:42:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderRefusedForSoldOutDish({ refusedAt: '2026-11-21T11:42:00.000Z' }) }),
    ]);
  });
});
