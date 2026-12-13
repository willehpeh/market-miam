import {
  CheckpointedProcessor,
  DomainEvent,
  InMemoryCheckpoint,
  InMemoryEventStore,
  PollingSubscription,
  Processor,
} from '@market-miam/event-sourcing';
import { InMemoryUnansweredOrders, OrderBooks, OrderPlaced } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { accountDisabled, merchantStream } from '../merchant-events';
import { orderBookStream, orderPlaced } from '../order-events';

type OrderWithdrawn = DomainEvent<'OrderWithdrawn', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  accountId: string;
  withdrawnAt: string;
}>;

const orderWithdrawn = (withdrawnAt: string): OrderWithdrawn => {
  const { vendorId, orderId, marketId, date, paymentId, accountId } = orderPlaced().payload;
  return { type: 'OrderWithdrawn', payload: { vendorId, orderId, marketId, date, paymentId, accountId, withdrawnAt }, version: 1 };
};

@CheckpointedProcessor('withdraws-held-orders')
class WithdrawsHeldOrders implements Processor {
  constructor(
    private readonly unanswered: InMemoryUnansweredOrders,
    private readonly orderBooks: OrderBooks,
  ) {}

  handle(): Promise<void> {
    return Promise.resolve();
  }

  eventTypes(): string[] {
    return ['PaymentAccountDisabled'];
  }
}

describe('Withdraws Held Orders', () => {
  const vendorId = orderPlaced().payload.vendorId;
  let store: InMemoryEventStore;
  let unanswered: InMemoryUnansweredOrders;
  let subscription: PollingSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    unanswered = new InMemoryUnansweredOrders();
    subscription = new PollingSubscription(
      store,
      new WithdrawsHeldOrders(unanswered, new OrderBooks(new VendorScopedEvents(store))),
      new InMemoryCheckpoint('withdraws-held-orders'),
    );
  });

  const given = async (placed: OrderPlaced, ...history: DomainEvent[]): Promise<void> => {
    const { vendorId, marketId, date, orderId, answerBy } = placed.payload;
    store.seedWith(['ordering-order-book', vendorId, marketId, date].join('/'), [placed, ...history], { vendorId });
    await unanswered.add({ vendorId, marketId, date, orderId, answerBy });
  };

  const disabledAt = async (at: string): Promise<void> => {
    store.seedWith(merchantStream(vendorId), [accountDisabled(vendorId, { disabledAt: at })], { vendorId });
    await subscription.poll();
  };

  it('withdraws the vendor’s orders awaiting an answer, leaving another vendor’s', async () => {
    await given(orderPlaced());
    await given(orderPlaced({ vendorId: 'another-vendor-id', orderId: 'another-order-id' }));

    await disabledAt('2026-11-21T11:47:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderWithdrawn('2026-11-21T11:47:00.000Z') }),
    ]);
  });
});
