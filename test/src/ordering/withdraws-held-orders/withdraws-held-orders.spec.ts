import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, ProcessorSubscription } from '@market-miam/event-sourcing';
import { InMemoryUnansweredOrders, OrderBooks, OrderPlaced, WithdrawHeldOrders, WithdrawHeldOrdersHandler, WithdrawsHeldOrders } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { FakeCommandGateway } from '../../fake-command-gateway';
import { accountDisabled, merchantStream } from '../merchant-events';
import { orderBookStream, orderPlaced, orderWithdrawn } from '../order-events';
import { processorSubscription } from '../../processor-subscription';

describe('Withdraws Held Orders', () => {
  const vendorId = 'vendor-id';
  let store: InMemoryEventStore;
  let unanswered: InMemoryUnansweredOrders;
  let subscription: ProcessorSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    unanswered = new InMemoryUnansweredOrders();
    const commands = new FakeCommandGateway().handling(
      WithdrawHeldOrders,
      new WithdrawHeldOrdersHandler(unanswered, new OrderBooks(new VendorScopedEvents(store))),
    );
    subscription = processorSubscription(store, new WithdrawsHeldOrders(), new InMemoryCheckpoint('withdraws-held-orders'), { commands });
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

  it('withdraws a vendor’s orders awaiting an answer when its payment account is disabled, at the time it was disabled', async () => {
    await given(orderPlaced());
    await placedWith('another-vendor-id', orderPlaced({ orderId: 'another-order-id' }));

    await disabledAt('2026-11-21T11:47:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderWithdrawn({ withdrawnAt: '2026-11-21T11:47:00.000Z' }) }),
    ]);
  });
});
