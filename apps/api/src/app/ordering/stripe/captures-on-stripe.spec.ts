import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DateClock, Url } from '@market-miam/common';
import { InMemoryCheckpoint, InMemoryEventStore, InMemoryFailedEvents, Outages, ProcessorSubscription, Tries } from '@market-miam/event-sourcing';
import { CapturesPayments, OrderAccepted, PaymentAccountId, PaymentsUnreachableError } from '@market-miam/ordering';
import { aCheckout } from '@market-miam/testing';
import { FakeStripe } from '../../testing/fake-stripe';
import { StripeCustomer } from '../../testing/stripe-customer';
import { KeyRefusedByStripeError } from './key-refused-by-stripe.error';
import { SecretKey } from './secret-key';
import { StripeApi } from './stripe-api';
import { StripePayments } from './stripe-payments';
import { StubCommandGateway } from '../../testing/stub-command-gateway';

type HeldPayment = { accountId: string; paymentId: string };

const ROSE = 'acct_rose';
const ODILE = 'acct_odile';

describe('CapturesPayments on FakeStripe', () => {
  let stripe: FakeStripe;
  let baseUrl: string;
  let payments: StripePayments;
  let events: InMemoryEventStore;
  let captures: ProcessorSubscription;

  beforeEach(async () => {
    stripe = new FakeStripe();
    baseUrl = await stripe.start();
    payments = new StripePayments(new StripeApi(new Url(baseUrl), new SecretKey('sk_test_fake'), () => new PaymentsUnreachableError()));
    events = new InMemoryEventStore();
    const outages = Outages.of(PaymentsUnreachableError, KeyRefusedByStripeError);
    captures = new ProcessorSubscription(events, new CapturesPayments(payments, new DateClock()), new InMemoryCheckpoint('captures-payments'), {
      name: 'captures-payments',
      tries: Tries.upTo(7, { outages, clock: new DateClock() }),
      failedEvents: new InMemoryFailedEvents(),
      commands: new StubCommandGateway(),
    });
  });

  afterEach(async () => {
    await stripe.stop();
  });

  async function aHeldPayment(accountId: string): Promise<HeldPayment> {
    const account = new PaymentAccountId(accountId);
    const customer = new StripeCustomer(baseUrl, 'sk_test_fake', accountId, 'marie@example.test');
    const checkoutId = await customer.pays(await payments.startCheckout(account, aCheckout()));
    return { accountId, paymentId: (await payments.completedCheckout(account, checkoutId)).order.paymentId.value() };
  }

  function orderAccepted(payment: HeldPayment): OrderAccepted {
    return {
      type: 'OrderAccepted',
      payload: { ...payment, orderId: 'order', marketId: 'market', date: '2026-12-26', acceptedAt: '2026-12-26T10:00:00.000Z' },
      version: 1,
    };
  }

  function acceptedInOrder(...held: HeldPayment[]): Promise<void> {
    return events.append('orders', held.map(orderAccepted), 0);
  }

  async function capturesRun(times = 1): Promise<void> {
    for (let run = 0; run < times; run++) {
      await captures.poll().catch(() => undefined);
    }
  }

  it("losing access to one vendor's Stripe account does not stop the other vendors' payments", async () => {
    const rosesPayment = await aHeldPayment(ROSE);
    const odilesPayment = await aHeldPayment(ODILE);
    stripe.loseAccessTo(ROSE);

    await acceptedInOrder(rosesPayment, odilesPayment);
    await capturesRun(7);

    expect(stripe.capturedPayments()).toEqual([odilesPayment.paymentId]);
  });

  it.each([401, 403])('a refusal of the platform key, a %i, loses no payment: each is captured once the key works again', async (status) => {
    const rosesPayment = await aHeldPayment(ROSE);
    const odilesPayment = await aHeldPayment(ODILE);
    await acceptedInOrder(rosesPayment, odilesPayment);

    stripe.answerEveryCallWith(status);
    await capturesRun();
    stripe.comeBack();
    await capturesRun();

    expect(stripe.capturedPayments()).toEqual([rosesPayment.paymentId, odilesPayment.paymentId]);
  });
});
