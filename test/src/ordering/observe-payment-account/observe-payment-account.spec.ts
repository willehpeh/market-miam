import { DomainEvent, InMemoryEventStore } from '@market-miam/event-sourcing';
import {
  CardPaymentsDisabled,
  CardPaymentsEnabled,
  DetailsAwaited,
  DetailsProvided,
  InformationDue,
  Merchants,
  ObservePaymentAccountHandler,
} from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import {
  accountEnabled,
  detailsAwaited,
  detailsProvided,
  issueDetected,
  issueResolved,
  merchantStream,
  registrationConfirmed,
  registrationFailed,
  registrationStarted,
} from '../merchant-events';
import { TestObservePaymentAccount } from './test-data';

describe('Observe Payment Account', () => {
  let store: InMemoryEventStore;
  let handler: ObservePaymentAccountHandler;

  beforeEach(() => {
    store = new InMemoryEventStore();
    handler = new ObservePaymentAccountHandler(new Merchants(new VendorScopedEvents(store)));
  });

  const given = (...history: DomainEvent[]): void => store.seedWith(merchantStream(), history, { vendorId: 'vendor-id' });

  it('confirms the open registration it observes, with the account Stripe made for it', async () => {
    given(registrationStarted());

    await handler.execute(TestObservePaymentAccount.valid());

    expect(store.newEvents()).toEqual([expect.objectContaining({ streamId: merchantStream(), ...registrationConfirmed() })]);
  });

  it('records nothing when the registration is already confirmed', async () => {
    given(registrationStarted(), registrationConfirmed());

    await handler.execute(TestObservePaymentAccount.valid());

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing for a registration other than the open one', async () => {
    given(registrationStarted('vendor-id', { registrationId: 'another-registration-id' }));

    await handler.execute(TestObservePaymentAccount.valid());

    expect(store.newEvents()).toEqual([]);
  });

  it('records the account enabled when its card payments become active', async () => {
    given(registrationStarted(), registrationConfirmed());

    await handler.execute(TestObservePaymentAccount.with({ cardPayments: new CardPaymentsEnabled() }));

    expect(store.newEvents()).toEqual([expect.objectContaining({ streamId: merchantStream(), ...accountEnabled() })]);
  });

  it('records nothing when card payments are still active', async () => {
    given(registrationStarted(), registrationConfirmed(), accountEnabled());

    await handler.execute(TestObservePaymentAccount.with({ cardPayments: new CardPaymentsEnabled() }));

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing about an account left over from a registration that failed', async () => {
    given(
      registrationStarted('vendor-id', { registrationId: 'failed-registration-id' }),
      registrationFailed('vendor-id', { registrationId: 'failed-registration-id' }),
      registrationStarted(),
      registrationConfirmed(),
    );

    await handler.execute(
      TestObservePaymentAccount.with({ registrationId: 'failed-registration-id', accountId: 'acct_left_over', cardPayments: new CardPaymentsEnabled() }),
    );

    expect(store.newEvents()).toEqual([]);
  });

  it('records the account disabled when its card payments stop being active', async () => {
    given(registrationStarted(), registrationConfirmed(), accountEnabled());

    await handler.execute(TestObservePaymentAccount.with({ cardPayments: new CardPaymentsDisabled() }));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: merchantStream(),
        type: 'PaymentAccountDisabled',
        payload: { vendorId: 'vendor-id', disabledAt: '2026-11-16T09:01:00.000Z' },
      }),
    ]);
  });

  it('records an issue when Stripe wants information from an enabled account by a deadline', async () => {
    given(registrationStarted(), registrationConfirmed(), accountEnabled());

    await handler.execute(TestObservePaymentAccount.with({ cardPayments: new CardPaymentsEnabled(), requirements: new InformationDue('2026-12-01T00:00:00.000Z') }));

    expect(store.newEvents()).toEqual([expect.objectContaining({ streamId: merchantStream(), ...issueDetected() })]);
  });

  it('records no issue for an account still onboarding, when everything is due', async () => {
    given(registrationStarted(), registrationConfirmed());

    await handler.execute(TestObservePaymentAccount.with({ cardPayments: new CardPaymentsDisabled(), requirements: new InformationDue('2026-12-01T00:00:00.000Z') }));

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing while the issue is still open', async () => {
    given(registrationStarted(), registrationConfirmed(), accountEnabled(), issueDetected());

    await handler.execute(TestObservePaymentAccount.with({ cardPayments: new CardPaymentsEnabled(), requirements: new InformationDue('2026-12-01T00:00:00.000Z') }));

    expect(store.newEvents()).toEqual([]);
  });

  it('records the issue resolved once nothing is due any more', async () => {
    given(registrationStarted(), registrationConfirmed(), accountEnabled(), issueDetected());

    await handler.execute(TestObservePaymentAccount.with({ cardPayments: new CardPaymentsEnabled() }));

    expect(store.newEvents()).toEqual([expect.objectContaining({ streamId: merchantStream(), ...issueResolved() })]);
  });

  it('records that the account awaits the vendor’s details once Stripe asks for them', async () => {
    given(registrationStarted(), registrationConfirmed(), detailsProvided());

    await handler.execute(TestObservePaymentAccount.with({ details: new DetailsAwaited() }));

    expect(store.newEvents()).toEqual([expect.objectContaining({ streamId: merchantStream(), ...detailsAwaited() })]);
  });

  it('records that the vendor has provided their details once nothing awaits them', async () => {
    given(registrationStarted(), registrationConfirmed());

    await handler.execute(TestObservePaymentAccount.with({ details: new DetailsProvided() }));

    expect(store.newEvents()).toEqual([expect.objectContaining({ streamId: merchantStream(), ...detailsProvided() })]);
  });

  it('records nothing new while the account still awaits the vendor', async () => {
    given(registrationStarted(), registrationConfirmed());

    await handler.execute(TestObservePaymentAccount.with({ details: new DetailsAwaited() }));

    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing new while nothing awaits the vendor', async () => {
    given(registrationStarted(), registrationConfirmed(), detailsProvided());

    await handler.execute(TestObservePaymentAccount.with({ details: new DetailsProvided() }));

    expect(store.newEvents()).toEqual([]);
  });
});
