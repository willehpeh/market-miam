import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, ProcessorSubscription } from '@market-miam/event-sourcing';
import { InMemoryUnansweredOrders, OrderBooks, OrderPlaced, WithdrawsHeldOrders } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { accountDisabled, merchantStream } from '../merchant-events';
import { dayClosedByHand, orderAccepted, orderBookStream, orderCancelled, orderExpired, orderPlaced, orderRefused, orderRefusedByClosing, orderWithdrawn } from '../order-events';
import { processorSubscription } from '../../processor-subscription';
import { processorContract } from '../../processor.contract';

describe('Withdraws Held Orders', () => {
  const vendorId = 'vendor-id';
  let store: InMemoryEventStore;
  let unanswered: InMemoryUnansweredOrders;
  let subscription: ProcessorSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    unanswered = new InMemoryUnansweredOrders();
    subscription = processorSubscription(
      store,
      new WithdrawsHeldOrders(unanswered, new OrderBooks(new VendorScopedEvents(store))),
      new InMemoryCheckpoint('withdraws-held-orders'),
    );
  });

  const placedWith = async (vendorId: string, placed: OrderPlaced, ...history: DomainEvent[]): Promise<void> => {
    const { marketId, date, orderId, answerBy } = placed.payload;
    store.seedWith(['ordering-order-book', vendorId, marketId, date].join('/'), [placed, ...history], { vendorId });
    await unanswered.add({ vendorId, marketId, date, orderId, answerBy });
  };

  const given = (placed: OrderPlaced, ...history: DomainEvent[]): Promise<void> => placedWith(vendorId, placed, ...history);

  const disabledAt = async (at: string): Promise<void> => {
    store.seedWith(merchantStream(vendorId), [accountDisabled({ disabledAt: at })], { vendorId });
    await subscription.poll();
  };

  processorContract('withdraws-held-orders', {
    store: () => store,
    processor: () => new WithdrawsHeldOrders(unanswered, new OrderBooks(new VendorScopedEvents(store))),
    examples: {
      PaymentAccountDisabled: async () => {
        await given(orderPlaced());
        store.seedWith(merchantStream(vendorId), [accountDisabled({ disabledAt: '2026-11-21T11:47:00.000Z' })], { vendorId });
      },
    },
  });

  it('withdraws the vendor’s orders awaiting an answer, leaving another vendor’s', async () => {
    await given(orderPlaced());
    await placedWith('another-vendor-id', orderPlaced({ orderId: 'another-order-id' }));

    await disabledAt('2026-11-21T11:47:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderWithdrawn({ withdrawnAt: '2026-11-21T11:47:00.000Z' }) }),
    ]);
  });

  it.each([
    ['accepted', orderAccepted()],
    ['refused', orderRefused()],
    ['cancelled', orderCancelled()],
    ['expired', orderExpired()],
  ])('records nothing for an order %s since the view listed it', async (_, answer) => {
    await given(orderPlaced(), answer);

    await disabledAt('2026-11-21T11:47:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing for an order already withdrawn', async () => {
    await given(orderPlaced(), orderWithdrawn());

    await disabledAt('2026-11-21T11:47:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing for an order refused by closing the day since the view listed it', async () => {
    await given(orderPlaced(), dayClosedByHand(), orderRefusedByClosing());

    await disabledAt('2026-11-21T11:47:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });
});
