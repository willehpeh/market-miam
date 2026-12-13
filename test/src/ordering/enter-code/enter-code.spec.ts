import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { Clock } from '@market-miam/common';
import { OrderBooks, OrderId } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { clockAt } from '../../clock-at';
import { orderAccepted, orderBookStream, orderPlaced, paymentTaken } from '../order-events';

type OrderCollected = DomainEvent<'OrderCollected', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  collectedAt: string;
}>;

const orderCollected = (overrides: Partial<OrderCollected['payload']> = {}): OrderCollected => {
  const { vendorId, orderId, marketId, date } = orderPlaced().payload;
  return { type: 'OrderCollected', payload: { vendorId, orderId, marketId, date, collectedAt: '2026-11-21T11:50:00.000Z', ...overrides }, version: 1 };
};

type CodeEntryOutcome = { outcome: 'collected'; orderId: OrderId };

class EnterCode extends Command<CodeEntryOutcome> {
  constructor(
    readonly vendorId: string,
    readonly marketId: string,
    readonly date: string,
    readonly code: string,
  ) { super(); }
}

@CommandHandler(EnterCode)
class EnterCodeHandler implements ICommandHandler<EnterCode> {
  constructor(
    private readonly orderBooks: OrderBooks,
    private readonly clock: Clock,
  ) {}

  execute(): Promise<CodeEntryOutcome> {
    return Promise.resolve({ outcome: 'collected', orderId: new OrderId('no-order-id') });
  }
}

describe('Enter Code', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const paidOrder = (orderId: string, number: number, code: string): DomainEvent[] =>
    [orderPlaced({ orderId, number }), orderAccepted({ orderId }), paymentTaken({ orderId, code })];

  const enterAt = (now: string, code: string) =>
    new EnterCodeHandler(new OrderBooks(new VendorScopedEvents(store)), clockAt('2026-11-21', now))
      .execute(new EnterCode('vendor-id', 'market-id', '2026-11-21', code));

  it('collects the paid order whose code the vendor enters', async () => {
    given(...paidOrder('order-id', 1, '123456'), ...paidOrder('another-order-id', 2, '654321'));

    const entry = await enterAt('2026-11-21T11:50:00.000Z', '654321');

    expect(entry).toEqual({ outcome: 'collected', orderId: new OrderId('another-order-id') });
    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...orderCollected({ orderId: 'another-order-id' }) }),
    ]);
  });
});
