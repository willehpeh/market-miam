import { Instant } from '@market-miam/common';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { OrderBooks, VendorMarketDay } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { dayClosedByHand, dayReopened, orderBookStream, orderPlaced, orderRefusedByClosing } from '../order-events';

class RecordDayReopened extends Command<void> {
  constructor(
    readonly day: VendorMarketDay,
    readonly reopenedAt: Instant,
  ) { super(); }
}

@CommandHandler(RecordDayReopened)
class RecordDayReopenedHandler implements ICommandHandler<RecordDayReopened> {
  constructor(private readonly orderBooks: OrderBooks) {}

  execute(_command: RecordDayReopened): Promise<void> {
    return Promise.resolve();
  }
}

describe('Record Day Reopened', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const reopenAt = (reopenedAt: string) =>
    new RecordDayReopenedHandler(new OrderBooks(new VendorScopedEvents(store))).execute(
      new RecordDayReopened(
        VendorMarketDay.from({ vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21' }),
        new Instant(reopenedAt),
      ),
    );

  it('records the day reopened on a book closed by hand', async () => {
    given(orderPlaced(), dayClosedByHand(), orderRefusedByClosing());

    await reopenAt('2026-11-21T11:50:00.000Z');

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: orderBookStream(), ...dayReopened({ reopenedAt: '2026-11-21T11:50:00.000Z' }) }),
    ]);
  });
});
