import { Instant } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { OrderBooks, VendorMarketDay } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { orderBookStream, orderPlaced } from '../order-events';

type DayClosedByHand = DomainEvent<'DayClosedByHand', {
  vendorId: string;
  marketId: string;
  date: string;
  closedAt: string;
}>;

type OrderRefusedByClosing = DomainEvent<'OrderRefusedByClosing', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  accountId: string;
  refusedAt: string;
}>;

const dayClosedByHand = (closedAt: string): DayClosedByHand => {
  const { vendorId, marketId, date } = orderPlaced().payload;
  return { type: 'DayClosedByHand', payload: { vendorId, marketId, date, closedAt }, version: 1 };
};

const orderRefusedByClosing = (
  { orderId, paymentId }: { orderId: string; paymentId: string },
  refusedAt: string,
): OrderRefusedByClosing => {
  const { vendorId, marketId, date, accountId } = orderPlaced().payload;
  return {
    type: 'OrderRefusedByClosing',
    payload: { vendorId, orderId, marketId, date, paymentId, accountId, refusedAt },
    version: 1,
  };
};

class RecordDayClosedByHand extends Command<void> {
  constructor(
    readonly day: VendorMarketDay,
    readonly closedAt: Instant,
  ) { super(); }
}

@CommandHandler(RecordDayClosedByHand)
class RecordDayClosedByHandHandler implements ICommandHandler<RecordDayClosedByHand> {
  constructor(private readonly orderBooks: OrderBooks) {}

  execute(_command: RecordDayClosedByHand): Promise<void> {
    return Promise.resolve();
  }
}

describe('Record Day Closed By Hand', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const closeAt = (closedAt: string) =>
    new RecordDayClosedByHandHandler(new OrderBooks(new VendorScopedEvents(store))).execute(
      new RecordDayClosedByHand(
        VendorMarketDay.from({ vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21' }),
        new Instant(closedAt),
      ),
    );

  it('records the day closed by hand, then refuses each order awaiting an answer by closing', async () => {
    given(
      orderPlaced(),
      orderPlaced({ orderId: 'second-order-id', paymentId: 'pi_test_2', number: 2 }),
    );

    await closeAt('2026-11-21T11:45:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...dayClosedByHand('2026-11-21T11:45:00.000Z') }),
      expect.objectContaining({
        streamId: orderBookStream(),
        ...orderRefusedByClosing({ orderId: 'order-id', paymentId: 'pi_test_1' }, '2026-11-21T11:45:00.000Z'),
      }),
      expect.objectContaining({
        streamId: orderBookStream(),
        ...orderRefusedByClosing({ orderId: 'second-order-id', paymentId: 'pi_test_2' }, '2026-11-21T11:45:00.000Z'),
      }),
    ]);
  });
});
