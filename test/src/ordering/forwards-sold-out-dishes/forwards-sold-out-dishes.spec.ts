import { InMemoryCheckpoint, InMemoryEventStore, ProcessorSubscription } from '@market-miam/event-sourcing';
import { ItemMarkedAsSoldOut, VariantMarkedAsSoldOut } from '@market-miam/market-days-published-language';
import { ForwardsSoldOutDishes, OrderBooks, RefuseOrdersForSoldOutDish, RefuseOrdersForSoldOutDishHandler } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { FakeCommandGateway } from '../../fake-command-gateway';
import { orderBookStream, orderPlaced, orderRefusedForSoldOutDish } from '../order-events';
import { processorSubscription } from '../../processor-subscription';

const marketDayStream = ['market-day', 'vendor-id', 'market-id', '2026-11-21'].join('/');
const secondVendorsOrderBook = ['ordering-order-book', 'second-vendor-id', 'market-id', '2026-11-21'].join('/');

const itemMarkedAsSoldOut = (itemId: string): ItemMarkedAsSoldOut =>
  ({ type: 'ItemMarkedAsSoldOut', payload: { itemId, marketId: 'market-id', date: '2026-11-21', time: '12:45' }, version: 1 });

const variantMarkedAsSoldOut = (itemId: string, variantId: string): VariantMarkedAsSoldOut =>
  ({ type: 'VariantMarkedAsSoldOut', payload: { itemId, variantId, marketId: 'market-id', date: '2026-11-21', time: '12:45' }, version: 1 });

describe('Forwards sold-out dishes', () => {
  let store: InMemoryEventStore;
  let subscription: ProcessorSubscription;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    store = new InMemoryEventStore();
    const commands = new FakeCommandGateway()
      .handling(RefuseOrdersForSoldOutDish, new RefuseOrdersForSoldOutDishHandler(new OrderBooks(new VendorScopedEvents(store))));
    subscription = processorSubscription(store, new ForwardsSoldOutDishes(), new InMemoryCheckpoint('forwards-sold-out-dishes'), { commands });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('a dish its vendor marks sold out refuses that vendor’s waiting order with the dish, at the second the mark was stored, and leaves a second vendor’s order with the same dish', async () => {
    store.seedWith(orderBookStream(), [orderPlaced()], { vendorId: 'vendor-id' });
    store.seedWith(secondVendorsOrderBook, [orderPlaced({ orderId: 'second-order-id', paymentId: 'pi_test_2' })], { vendorId: 'second-vendor-id' });
    vi.setSystemTime(new Date('2026-11-21T11:45:30.000Z'));
    store.seedWith(marketDayStream, [itemMarkedAsSoldOut('dish-id')], { vendorId: 'vendor-id' });

    await subscription.poll();

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderRefusedForSoldOutDish({ refusedAt: '2026-11-21T11:45:30.000Z' }) }),
    ]);
  });

  it('a format its vendor marks sold out refuses the waiting order with that format', async () => {
    store.seedWith(orderBookStream(), [orderPlaced()], { vendorId: 'vendor-id' });
    vi.setSystemTime(new Date('2026-11-21T11:45:30.000Z'));
    store.seedWith(marketDayStream, [variantMarkedAsSoldOut('another-dish-id', 'small-id')], { vendorId: 'vendor-id' });

    await subscription.poll();

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        ...orderRefusedForSoldOutDish({
          soldOut: { dishId: 'another-dish-id', variantId: 'small-id', name: 'Another dish', variant: 'Small' },
          refusedAt: '2026-11-21T11:45:30.000Z',
        }),
      }),
    ]);
  });

  it('refuses at the instant the mark records, whenever the event was stored', async () => {
    vi.useRealTimers();
    store.seedWith(orderBookStream(), [orderPlaced()], { vendorId: 'vendor-id' });
    const soldOut = itemMarkedAsSoldOut('dish-id');
    store.seedWith(marketDayStream, [{ ...soldOut, payload: { ...soldOut.payload, soldOutAt: '2026-11-21T11:44:10.500Z' } }], { vendorId: 'vendor-id' });

    await subscription.poll();

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderRefusedForSoldOutDish({ refusedAt: '2026-11-21T11:44:10.500Z' }) }),
    ]);
  });
});
