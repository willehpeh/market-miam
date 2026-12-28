import { Instant, StubClock } from '@market-miam/common';
import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore, ProcessorSubscription } from '@market-miam/event-sourcing';
import { EmailsOperator, InMemoryOperatorEmails, OperatorEmailsUnreachableError } from '@market-miam/ordering';
import { orderBookStream, paymentCapturedByHand, wrongCodeAlarmTripped } from '../order-events';
import { processorSubscription } from '../../processor-subscription';
import { processorContract } from '../../processor.contract';

describe('Emails Operator', () => {
  let now: string;
  let store: InMemoryEventStore;
  let emails: InMemoryOperatorEmails;
  let subscription: ProcessorSubscription;

  beforeEach(() => {
    store = new InMemoryEventStore();
    emails = new InMemoryOperatorEmails();
    now = '2026-11-21T12:00:00.000Z';
    subscription = processorSubscription(store, new EmailsOperator(emails, new StubClock(() => new Instant(now))), new InMemoryCheckpoint('emails-operator'));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(orderBookStream(), history, { vendorId: 'vendor-id' });

  processorContract('emails-operator', {
    store: () => store,
    processor: () => new EmailsOperator(emails, new StubClock(() => new Instant(now))),
    examples: {
      WrongCodeAlarmTripped: () => given(wrongCodeAlarmTripped()),
      PaymentCapturedByHand: () => given(paymentCapturedByHand()),
    },
  });

  it('emails the operator of a wrong-code alarm tripped: the vendor, the market, its date and when', async () => {
    given(wrongCodeAlarmTripped({ trippedAt: '2026-11-21T11:50:00.000Z' }));

    await subscription.poll();

    expect(emails.sent()).toEqual([{ vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21', trippedAt: '2026-11-21T11:50:00.000Z' }]);
  });

  it('emails the operator of a payment captured by hand: the vendor, the market, its date, the payment and when', async () => {
    given(paymentCapturedByHand({ paymentId: 'payment-id', capturedAt: '2026-11-21T11:46:00.000Z' }));

    await subscription.poll();

    expect(emails.sent()).toEqual([
      { vendorId: 'vendor-id', marketId: 'market-id', date: '2026-11-21', paymentId: 'payment-id', capturedAt: '2026-11-21T11:46:00.000Z' },
    ]);
  });
  it('emails the operator once its emails can be sent again, having failed while they could not', async () => {
    given(wrongCodeAlarmTripped());
    emails.goUnreachable();
    await expect(subscription.poll()).rejects.toThrow(OperatorEmailsUnreachableError);

    emails.comeBack();
    await subscription.poll();

    expect(emails.sent()).toHaveLength(1);
  });
  it.each([
    ['a wrong-code alarm tripped', wrongCodeAlarmTripped()],
    ['a payment captured by hand', paymentCapturedByHand()],
  ])('emails nothing of %s once its market day is over', async (_alarm, event) => {
    given(event);
    now = '2026-11-21T23:00:00.000Z';

    await subscription.poll();

    expect(emails.sent()).toEqual([]);
  });
});
