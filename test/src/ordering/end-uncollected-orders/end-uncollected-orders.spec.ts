import { Clock } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryTradingDays, OrderBooks, OrderPlaced, TradingDays, VendorMarketDay } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { clockAt } from '../../clock-at';
import { orderAccepted, orderBookStream, orderPlaced, paymentTaken } from '../order-events';

type OrderNotCollected = DomainEvent<'OrderNotCollected', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  notCollectedAt: string;
}>;

const orderNotCollected = (notCollectedAt: string): OrderNotCollected => {
  const { vendorId, orderId, marketId, date } = orderPlaced().payload;
  return { type: 'OrderNotCollected', payload: { vendorId, orderId, marketId, date, notCollectedAt }, version: 1 };
};

type UncollectedOrder = { vendorId: string; marketId: string; date: string; orderId: string };

abstract class UncollectedOrders {
  abstract days(): Promise<VendorMarketDay[]>;
}

class InMemoryUncollectedOrders implements UncollectedOrders {
  private orders: UncollectedOrder[] = [];

  async add(order: UncollectedOrder): Promise<void> {
    this.orders.push(order);
  }

  async days(): Promise<VendorMarketDay[]> {
    return this.orders.map(({ vendorId, marketId, date }) => VendorMarketDay.from({ vendorId, marketId, date }));
  }
}

class EndUncollectedOrders extends Command<void> {}

@CommandHandler(EndUncollectedOrders)
class EndUncollectedOrdersHandler implements ICommandHandler<EndUncollectedOrders> {
  constructor(
    private readonly uncollected: UncollectedOrders,
    private readonly tradingDays: TradingDays,
    private readonly orderBooks: OrderBooks,
    private readonly clock: Clock,
  ) {}

  execute(): Promise<void> {
    return Promise.resolve();
  }
}

describe('End Uncollected Orders', () => {
  let store: InMemoryEventStore;
  let uncollected: InMemoryUncollectedOrders;
  let tradingDays: InMemoryTradingDays;

  beforeEach(() => {
    store = new InMemoryEventStore();
    uncollected = new InMemoryUncollectedOrders();
    tradingDays = new InMemoryTradingDays();
  });

  const given = async (placed: OrderPlaced, ...history: DomainEvent[]): Promise<void> => {
    store.seedWith(orderBookStream(), [placed, ...history], { vendorId: 'vendor-id' });
    const { vendorId, marketId, date, orderId } = placed.payload;
    await uncollected.add({ vendorId, marketId, date, orderId });
  };

  const endAt = (now: string) =>
    new EndUncollectedOrdersHandler(uncollected, tradingDays, new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute();

  it('records a paid order not collected as not collected once its day has ended', async () => {
    await given(orderPlaced(), orderAccepted(), paymentTaken());
    tradingDays.end();

    await endAt('2026-11-21T13:05:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderNotCollected('2026-11-21T13:05:00.000Z') }),
    ]);
  });
});
