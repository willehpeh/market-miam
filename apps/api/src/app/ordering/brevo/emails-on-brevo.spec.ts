import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DateClock, Email, Url } from '@market-miam/common';
import { InMemoryCheckpoint, InMemoryEventStore, InMemoryFailedEvents, Outages, ProcessorSubscription, Tries } from '@market-miam/event-sourcing';
import { EmailsCustomers, InMemorySellers, InMemoryStalls, OrderBooks, OrderPlaced, StorefrontAddresses } from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { FAKE_BREVO_KEY, FakeBrevo } from '../../testing/fake-brevo';
import { BrevoApi } from './brevo-api';
import { BrevoCustomerEmails } from './brevo-customer-emails';
import { BrevoKey } from './brevo-key';
import { BrevoOutbox } from './brevo-outbox';
import { BrevoUnreachableError } from './brevo-unreachable.error';
import { KeyRefusedByBrevoError } from './key-refused-by-brevo.error';
import { OutOfCreditsAtBrevoError } from './out-of-credits-at-brevo.error';
import { StubCommandGateway } from '../../testing/stub-command-gateway';

describe('EmailsCustomers on FakeBrevo', () => {
  let brevo: FakeBrevo;
  let events: InMemoryEventStore;
  let emails: ProcessorSubscription;
  let failedEvents: InMemoryFailedEvents;

  beforeEach(async () => {
    brevo = new FakeBrevo();
    events = new InMemoryEventStore();
    const api = new BrevoApi(new Url(await brevo.start()), new BrevoKey(FAKE_BREVO_KEY));
    const stalls = new InMemoryStalls();
    stalls.open({ vendorId: 'rose', marketId: 'belleville', name: 'Chez Rose', market: 'Marché de Belleville', subdomain: 'chez-rose' });
    const emailsCustomers = new EmailsCustomers(
      new BrevoCustomerEmails(new BrevoOutbox(api, new Email('commandes@marketmiam.fr'))),
      stalls,
      new StorefrontAddresses('https://{subdomain}.marketmiam.test'),
      new OrderBooks(new VendorScopedEvents(events)),
      new InMemorySellers(),
    );
    failedEvents = new InMemoryFailedEvents();
    const outages = Outages.of(BrevoUnreachableError, KeyRefusedByBrevoError, OutOfCreditsAtBrevoError);
    emails = new ProcessorSubscription(events, emailsCustomers, new InMemoryCheckpoint('emails-customers'), {
      name: 'emails-customers',
      tries: Tries.upTo(7, { outages, clock: new DateClock() }),
      failedEvents,
      commands: new StubCommandGateway(),
    });
  });

  afterEach(async () => {
    await brevo.stop();
  });

  function orderPlacedBy(customerEmail: string): OrderPlaced {
    return {
      type: 'OrderPlaced',
      payload: {
        orderId: `order-of-${customerEmail}`,
        marketId: 'belleville',
        date: '2026-12-26',
        lines: [{ dishId: 'dish', name: 'Tarte', quantity: 1, unitPrice: 650 }],
        number: 1,
        paymentId: 'pi_rose',
        accountId: 'acct_rose',
        acceptedTermsOfSale: '2026-12-01',
        customerEmail,
        placedAt: '2026-12-26T10:00:00.000Z',
        answerBy: '2026-12-26T10:15:00.000Z',
      },
      version: 1,
    };
  }

  function ordersPlacedBy(...customerEmails: string[]): Promise<void> {
    return events.append('orders', customerEmails.map(orderPlacedBy), 0, { vendorId: 'rose' });
  }

  async function emailsRun(times = 1): Promise<void> {
    for (let run = 0; run < times; run++) {
      await emails.poll().catch(() => undefined);
    }
  }

  it.each([401, 403])("Brevo refusing the platform key, with a %i, loses no customer's email: each is sent once the key works again", async (status) => {
    await ordersPlacedBy('marie@example.test', 'paul@example.test');

    brevo.answerEveryCallWith(status);
    await emailsRun();
    brevo.comeBack();
    await emailsRun();

    expect(brevo.recipients()).toEqual(['marie@example.test', 'paul@example.test']);
  });

  it("running out of Brevo credits loses no customer's email: each is sent once there are credits again", async () => {
    await ordersPlacedBy('marie@example.test', 'paul@example.test');

    brevo.runOutOfCredits();
    await emailsRun();
    brevo.addCredits();
    await emailsRun();

    expect(brevo.recipients()).toEqual(['marie@example.test', 'paul@example.test']);
  });

  it("an email Brevo refuses is set aside, and the other customers' emails go", async () => {
    await ordersPlacedBy('marie@example.test', 'paul@example.test');
    brevo.refuseAddress('marie@example.test');

    await emailsRun(7);

    expect(failedEvents.positions()).toEqual([1]);
    expect(brevo.recipients()).toEqual(['paul@example.test']);
  });
});
