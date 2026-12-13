import { Clock } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { OrderBooks } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { clockAt } from '../../clock-at';
import { orderAccepted, orderBookStream, orderPlaced, paymentTaken } from '../order-events';

type OrderCollectedWithoutCode = DomainEvent<'OrderCollectedWithoutCode', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  collectedAt: string;
}>;

const orderCollectedWithoutCode = (collectedAt: string): OrderCollectedWithoutCode => {
  const { vendorId, orderId, marketId, date } = orderPlaced().payload;
  return { type: 'OrderCollectedWithoutCode', payload: { vendorId, orderId, marketId, date, collectedAt }, version: 1 };
};

class HandOverWithoutCode extends Command<void> {
  constructor(
    readonly vendorId: string,
    readonly marketId: string,
    readonly date: string,
    readonly orderId: string,
  ) { super(); }
}

@CommandHandler(HandOverWithoutCode)
class HandOverWithoutCodeHandler implements ICommandHandler<HandOverWithoutCode> {
  constructor(
    private readonly orderBooks: OrderBooks,
    private readonly clock: Clock,
  ) {}

  execute(): Promise<void> {
    return Promise.resolve();
  }
}

describe('Hand Over Without Code', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const handOverAt = (now: string, orderId = 'order-id') =>
    new HandOverWithoutCodeHandler(new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new HandOverWithoutCode('vendor-id', 'market-id', '2026-11-21', orderId));

  it('records a paid order collected without its code', async () => {
    given(orderPlaced(), orderAccepted(), paymentTaken());

    await handOverAt('2026-11-21T11:50:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderCollectedWithoutCode('2026-11-21T11:50:00.000Z') }),
    ]);
  });
});
