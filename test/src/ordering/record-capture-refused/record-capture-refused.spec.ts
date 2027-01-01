import { Command } from '@nestjs/cqrs';
import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import { OrderBooks } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { orderAccepted, orderBookStream, orderPlaced } from '../order-events';

declare class RecordCaptureRefused extends Command<void> {
  constructor(vendorId: string, marketId: string, date: string, orderId: string, refusedAt: string);
}

declare class RecordCaptureRefusedHandler {
  constructor(orderBooks: OrderBooks);
  execute(command: RecordCaptureRefused): Promise<void>;
}

describe('Record Capture Refused', () => {
  let store: InMemoryEventStore;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  const recordCaptureRefused = async () =>
    new RecordCaptureRefusedHandler(new OrderBooks(new VendorScopedEvents(store)))
      .execute(new RecordCaptureRefused('vendor-id', 'market-id', '2026-11-21', 'order-id', '2026-11-21T11:45:07.000Z'));

  it('leaves unpaid the accepted order whose capture was refused, and not the other accepted beside it', async () => {
    const another = { orderId: 'another-order-id', paymentId: 'pi_test_another' };
    given(orderPlaced(), orderAccepted(), orderPlaced(another), orderAccepted(another));

    await expect(recordCaptureRefused()).resolves.toBeUndefined();

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: orderBookStream(),
        type: 'CaptureRefused',
        payload: { orderId: 'order-id', marketId: 'market-id', date: '2026-11-21', paymentId: 'pi_test_1', refusedAt: '2026-11-21T11:45:07.000Z' },
      }),
      expect.objectContaining({
        streamId: orderBookStream(),
        type: 'OrderLeftUnpaid',
        payload: { orderId: 'order-id', marketId: 'market-id', date: '2026-11-21', paymentId: 'pi_test_1', accountId: 'acct_test_1', leftUnpaidAt: '2026-11-21T11:45:07.000Z' },
      }),
    ]);
  });
});
