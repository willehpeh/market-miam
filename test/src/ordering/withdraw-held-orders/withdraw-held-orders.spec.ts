import { Command, ICommandHandler } from '@nestjs/cqrs';
import { Instant } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryUnansweredOrders, OrderBooks, OrderPlaced, UnansweredOrders } from '@market-miam/ordering';
import { VendorId, VendorScopedEvents } from '@market-miam/shared-kernel';
import { dayClosedByHand, orderAccepted, orderBookStream, orderCancelled, orderExpired, orderPlaced, orderRefused, orderRefusedByClosing, orderWithdrawn } from '../order-events';

class WithdrawHeldOrders extends Command<void> {
  constructor(
    readonly vendorId: VendorId,
    readonly withdrawnAt: Instant,
  ) {
    super();
  }
}

class WithdrawHeldOrdersHandler implements ICommandHandler<WithdrawHeldOrders> {
  constructor(
    private readonly unanswered: UnansweredOrders,
    private readonly orderBooks: OrderBooks,
  ) {}

  execute(_: WithdrawHeldOrders): Promise<void> {
    return Promise.resolve();
  }
}

describe('Withdraw Held Orders', () => {
  const vendorId = 'vendor-id';
  let store: InMemoryEventStore;
  let unanswered: InMemoryUnansweredOrders;

  beforeEach(() => {
    store = new InMemoryEventStore();
    unanswered = new InMemoryUnansweredOrders();
  });

  const placedWith = async (vendorId: string, placed: OrderPlaced, ...history: DomainEvent[]): Promise<void> => {
    const { marketId, date, orderId, answerBy } = placed.payload;
    store.seedWith(['ordering-order-book', vendorId, marketId, date].join('/'), [placed, ...history], { vendorId });
    await unanswered.add({ vendorId, marketId, date, orderId, answerBy });
  };

  const given = (placed: OrderPlaced, ...history: DomainEvent[]): Promise<void> => placedWith(vendorId, placed, ...history);

  const withdrawAt = (at: string): Promise<void> =>
    new WithdrawHeldOrdersHandler(unanswered, new OrderBooks(new VendorScopedEvents(store))).execute(
      new WithdrawHeldOrders(new VendorId(vendorId), new Instant(at)),
    );

  it('withdraws the vendor’s orders awaiting an answer, leaving another vendor’s', async () => {
    await given(orderPlaced());
    await placedWith('another-vendor-id', orderPlaced({ orderId: 'another-order-id' }));

    await withdrawAt('2026-11-21T11:47:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderWithdrawn({ withdrawnAt: '2026-11-21T11:47:00.000Z' }) }),
    ]);
  });

  it.each([
    ['accepted', orderAccepted()],
    ['refused', orderRefused()],
    ['cancelled', orderCancelled()],
    ['expired', orderExpired()],
    ['already withdrawn', orderWithdrawn()],
  ])('records nothing for an order %s since the view listed it', async (_, answer) => {
    await given(orderPlaced(), answer);

    await withdrawAt('2026-11-21T11:47:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing for an order refused by closing the day since the view listed it', async () => {
    await given(orderPlaced(), dayClosedByHand(), orderRefusedByClosing());

    await withdrawAt('2026-11-21T11:47:00.000Z');

    expect(store.newEvents()).toEqual([]);
  });
});
