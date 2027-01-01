import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, ProjectionSubscription } from '@market-miam/event-sourcing';
import { InMemoryOrderListViews, OrderListProjection } from '@market-miam/ordering';
import {
  captureRefused,
  dayClosedByHand,
  holdReleased,
  orderAccepted,
  orderBookStream,
  orderCancelled,
  orderCapturedByHand,
  orderCollected,
  orderCollectedWithoutCode,
  orderDisputed,
  orderExpired,
  orderForfeitedByVendor,
  orderLeftUnpaid,
  orderNotCollected,
  orderNotPlaced,
  orderPlaced,
  orderRefundedInFull,
  orderRefusedByClosing,
  orderRefusedForSoldOutDish,
  orderReleased,
  orderWithdrawn,
  paymentCapturedByHand,
  paymentDisputed,
  paymentRefunded,
  paymentTaken,
} from '../order-events';
import { vendorMarketDay } from './test-data';

describe('OrderList', () => {
  let store: InMemoryEventStore;
  let views: InMemoryOrderListViews;
  let subscription: ProjectionSubscription;

  const given = (...history: DomainEvent[]): void =>
    store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  beforeEach(() => {
    store = new InMemoryEventStore();
    views = new InMemoryOrderListViews();
    subscription = new ProjectionSubscription(store, new OrderListProjection(views), new InMemoryCheckpoint('order-list'));
  });

  it('lists a placed order by its ID in its day, received at its time in Paris, awaiting the vendor’s answer', async () => {
    given(orderPlaced());

    await subscription.poll();

    expect(await views.forMarketDay(vendorMarketDay('vendor-id', 'market-id', '2026-11-21'))).toEqual([
      {
        orderId: 'order-id',
        number: 1,
        lines: [
          { name: 'Dish', quantity: 2, dishId: 'dish-id' },
          { name: 'Another dish · Small', quantity: 1, dishId: 'another-dish-id', variantId: 'small-id' },
        ],
        total: 3400,
        receivedAt: '12:42',
        answerBy: '12:57',
        state: 'awaiting-answer',
      },
    ]);
  });

  it('lists each line with the dish and the format it is of, for the vendor to say which ran out', async () => {
    given(orderPlaced());

    await subscription.poll();

    const [order] = await views.forMarketDay(vendorMarketDay('vendor-id', 'market-id', '2026-11-21'));
    expect(order.lines).toEqual([
      expect.objectContaining({ dishId: 'dish-id' }),
      expect.objectContaining({ dishId: 'another-dish-id', variantId: 'small-id' }),
    ]);
  });

  it('lists the time a placed order must be answered by, in Paris', async () => {
    given(orderPlaced());

    await subscription.poll();

    expect(await views.forMarketDay(vendorMarketDay('vendor-id', 'market-id', '2026-11-21'))).toEqual([
      expect.objectContaining({ orderId: 'order-id', answerBy: '12:57' }),
    ]);
  });

  it('lists when an accepted order was accepted, in Paris', async () => {
    given(orderPlaced(), orderAccepted());

    await subscription.poll();

    expect(await views.forMarketDay(vendorMarketDay('vendor-id', 'market-id', '2026-11-21'))).toEqual([
      expect.objectContaining({ orderId: 'order-id', acceptedAt: '12:45' }),
    ]);
  });

  it('keeps when a paid order was accepted', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken());

    await subscription.poll();

    expect(await views.forMarketDay(vendorMarketDay('vendor-id', 'market-id', '2026-11-21'))).toEqual([
      expect.objectContaining({ orderId: 'order-id', acceptedAt: '12:45' }),
    ]);
  });

  it('lists when a cancelled order was cancelled, in Paris', async () => {
    given(orderPlaced(), orderCancelled());

    await subscription.poll();

    expect(await views.forMarketDay(vendorMarketDay('vendor-id', 'market-id', '2026-11-21'))).toEqual([
      expect.objectContaining({ orderId: 'order-id', cancelledAt: '12:44' }),
    ]);
  });

  it.each([
    ['with its code', orderCollected()],
    ['without its code', orderCollectedWithoutCode()],
  ])('lists when an order collected %s was collected, in Paris', async (_, collected) => {
    given(orderPlaced(), orderAccepted(), paymentTaken(), collected);

    await subscription.poll();

    expect(await views.forMarketDay(vendorMarketDay('vendor-id', 'market-id', '2026-11-21'))).toEqual([
      expect.objectContaining({ orderId: 'order-id', collectedAt: '12:50' }),
    ]);
  });

  it.each([
    ['accepted', [orderAccepted()]],
    ['paid', [orderAccepted(), paymentTaken()]],
    ['not-collected', [orderAccepted(), paymentTaken(), orderNotCollected()]],
    ['collected', [orderAccepted(), paymentTaken(), orderCollected()]],
    ['collected-without-code', [orderAccepted(), paymentTaken(), orderCollectedWithoutCode()]],
  ])('follows an order to %s', async (state, events) => {
    given(orderPlaced(), ...events);

    await subscription.poll();

    expect(await views.forMarketDay(vendorMarketDay('vendor-id', 'market-id', '2026-11-21'))).toEqual([
      expect.objectContaining({ orderId: 'order-id', state }),
    ]);
  });

  it.each([
    ['refused', [orderRefusedForSoldOutDish()]],
    ['cancelled', [orderCancelled()]],
    ['expired', [orderExpired()]],
    ['withdrawn', [orderWithdrawn()]],
    ['released', [holdReleased(), orderReleased()]],
    ['unpaid', [orderAccepted(), captureRefused(), orderLeftUnpaid()]],
    ['captured-by-hand', [paymentCapturedByHand(), orderCapturedByHand()]],
    ['refused-by-closing', [dayClosedByHand(), orderRefusedByClosing()]],
    ['refused', [orderRefusedForSoldOutDish()]],
    ['forfeited', [orderAccepted(), paymentTaken(), orderForfeitedByVendor()]],
    ['refunded', [orderAccepted(), paymentTaken(), paymentRefunded(), orderRefundedInFull()]],
    ['disputed', [orderAccepted(), paymentTaken(), paymentDisputed(), orderDisputed()]],
  ])('follows an order to its ending, %s', async (state, events) => {
    given(orderPlaced(), ...events);

    await subscription.poll();

    expect(await views.forMarketDay(vendorMarketDay('vendor-id', 'market-id', '2026-11-21'))).toEqual([
      expect.objectContaining({ orderId: 'order-id', state }),
    ]);
  });

  it('lists an order with the name its customer gave', async () => {
    given(orderPlaced({ customerName: 'Marie' }));

    await subscription.poll();

    expect(await views.forMarketDay(vendorMarketDay('vendor-id', 'market-id', '2026-11-21'))).toEqual([
      expect.objectContaining({ number: 1, customerName: 'Marie' }),
    ]);
  });

  it('clears the names of every market day through the one whose customer details were erased, keeping a later day’s', async () => {
    store.seedWith('ordering-order-book/vendor-id/market-id/2026-11-21', [orderPlaced({ customerName: 'Marie' })], { vendorId: 'vendor-id' });
    store.seedWith('ordering-order-book/vendor-id/market-id/2026-11-22', [orderPlaced({ date: '2026-11-22', customerName: 'Paul' })], { vendorId: 'vendor-id' });
    store.seedWith('ordering-customer-details-erasure/2026-11-21', [{ type: 'CustomerDetailsErased', payload: { through: '2026-11-21' }, version: 1 }]);

    await subscription.poll();

    expect(await views.forMarketDay(vendorMarketDay('vendor-id', 'market-id', '2026-11-21'))).toEqual([
      expect.objectContaining({ number: 1, customerName: undefined }),
    ]);
    expect(await views.forMarketDay(vendorMarketDay('vendor-id', 'market-id', '2026-11-22'))).toEqual([
      expect.objectContaining({ number: 1, customerName: 'Paul' }),
    ]);
  });

  it('leaves an order not placed off the list', async () => {
    given(orderNotPlaced());

    await subscription.poll();

    expect(await views.forMarketDay(vendorMarketDay('vendor-id', 'market-id', '2026-11-21'))).toEqual([]);
  });
});
