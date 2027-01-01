import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, ProcessorSubscription } from '@market-miam/event-sourcing';
import { Instant, StubClock } from '@market-miam/common';
import { CaptureRefusedError, CapturesPayments, InMemoryPayments, PaymentAccountId, PaymentId, OrderBooks, PaymentsUnreachableError, RecordCaptureRefused, RecordCaptureRefusedHandler } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { FakeCommandGateway } from '../../fake-command-gateway';
import { orderAccepted, orderBookStream, orderPlaced } from '../order-events';
import { processorSubscription } from '../../processor-subscription';

describe('Captures Payments', () => {
  let store: InMemoryEventStore;
  let payments: InMemoryPayments;
  let subscription: ProcessorSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    payments = new InMemoryPayments();
    const commands = new FakeCommandGateway().handling(RecordCaptureRefused, new RecordCaptureRefusedHandler(new OrderBooks(new VendorScopedEvents(store))));
    const clock = new StubClock(() => new Instant('2026-11-21T11:45:07.000Z'));
    subscription = processorSubscription(store, new CapturesPayments(payments, clock), new InMemoryCheckpoint('captures-payments'), { commands });
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  it('captures the hold of an accepted order', async () => {
    given(orderPlaced(), orderAccepted());

    await subscription.poll();

    expect(payments.capturedPayments()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });

  it('tries the capture again when Stripe gives no answer', async () => {
    given(orderPlaced(), orderAccepted());

    payments.goUnreachable();
    await expect(subscription.poll()).rejects.toThrow(PaymentsUnreachableError);
    payments.comeBack();
    await subscription.poll();

    expect(payments.capturedPayments()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_1' }]);
  });

  it('leaves unpaid the accepted order whose capture the bank declines, and captures the other accepted beside it', async () => {
    const another = { orderId: 'another-order-id', paymentId: 'pi_test_another' };
    given(orderPlaced(), orderAccepted(), orderPlaced(another), orderAccepted(another));
    payments.declineCapturesOf('pi_test_1');

    await subscription.poll();

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ type: 'CaptureRefused', payload: expect.objectContaining({ orderId: 'order-id', refusedAt: '2026-11-21T11:45:07.000Z' }) }),
      expect.objectContaining({ type: 'OrderLeftUnpaid', payload: expect.objectContaining({ orderId: 'order-id' }) }),
    ]);
    expect(payments.capturedPayments()).toEqual([{ accountId: 'acct_test_1', paymentId: 'pi_test_another' }]);
  });

  it('fails the try and leaves the order accepted when the capture is refused for any other reason', async () => {
    given(orderPlaced(), orderAccepted());
    await payments.release(new PaymentAccountId('acct_test_1'), new PaymentId('pi_test_1'));

    await expect(subscription.poll()).rejects.toThrow(CaptureRefusedError);

    expect(store.newEvents()).toEqual([]);
  });
});
