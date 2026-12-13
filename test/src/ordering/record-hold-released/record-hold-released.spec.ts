import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { InMemoryPayments, OrderBooks, Payments } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { Command } from '@nestjs/cqrs';
import { orderBookStream, orderPlaced, orderRefused } from '../order-events';
import { TestCompletedCheckout } from '../place-order/test-data';

type HoldReleased = DomainEvent<'HoldReleased', {
  vendorId: string;
  orderId: string;
  marketId: string;
  date: string;
  paymentId: string;
  releasedAt: string;
}>;

class RecordHoldReleased extends Command<void> {
  constructor(
    readonly accountId: string,
    readonly paymentId: string,
    readonly releasedAt: string,
  ) { super(); }
}

class RecordHoldReleasedHandler {
  constructor(
    private readonly payments: Payments,
    private readonly orderBooks: OrderBooks,
  ) {}

  execute(_command: RecordHoldReleased): Promise<void> {
    return Promise.resolve();
  }
}

const holdReleased = (releasedAt: string): HoldReleased => {
  const { vendorId, orderId, marketId, date, paymentId } = orderPlaced().payload;
  return { type: 'HoldReleased', payload: { vendorId, orderId, marketId, date, paymentId, releasedAt }, version: 1 };
};

describe('Record Hold Released', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    payments.complete('cs_test_1', TestCompletedCheckout.valid());
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const recordHoldReleased = () =>
    new RecordHoldReleasedHandler(payments, new OrderBooks(new VendorScopedEvents(store)))
      .execute(new RecordHoldReleased('acct_test_1', 'pi_test_1', '2026-11-21T11:45:07.000Z'));

  it('records the release of a refused order’s hold', async () => {
    given(orderPlaced(), orderRefused());

    await recordHoldReleased();

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...holdReleased('2026-11-21T11:45:07.000Z') }),
    ]);
  });
});
