import { Url } from '@market-miam/common';
import { InMemoryCheckpoint, InMemoryEventStore, ProcessorSubscription } from '@market-miam/event-sourcing';
import {
  AccountToken,
  CreatesPaymentAccounts,
  FailPaymentAccountRegistration,
  FailPaymentAccountRegistrationHandler,
  InMemoryPaymentAccountRequests,
  InMemoryPaymentAccounts,
  InMemoryPublishedStorefronts,
  Merchants,
  PaymentAccounts,
  PaymentAccountsUnreachableError,
  Registration,
  RegistrationFailures,
  RegistrationId,
  StartPaymentAccountRegistrationHandler,
  StorefrontAddresses,
} from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { FakeCommandGateway } from '../../fake-command-gateway';
import { merchantStream, registrationFailed, registrationStarted } from '../merchant-events';
import { TestStartPaymentAccountRegistration } from '../start-payment-account-registration/test-data';
import { processorSubscription } from '../../processor-subscription';
import { processorContract } from '../../processor.contract';

const STOREFRONT_HOME = new Url('https://chez-sonde.marketmiam.test/');
const NOW = '2026-11-16T09:00:05.000Z';

describe('Creates Payment Accounts', () => {
  const registration = TestStartPaymentAccountRegistration.valid();
  const requested: Registration = {
    vendorId: registration.vendorId,
    registrationId: new RegistrationId(registration.registrationId),
    accountToken: new AccountToken(registration.accountToken),
    businessUrl: STOREFRONT_HOME,
  };

  let store: InMemoryEventStore;
  let merchants: Merchants;
  let storefronts: InMemoryPublishedStorefronts;

  beforeEach(() => {
    store = new InMemoryEventStore();
    merchants = new Merchants(new VendorScopedEvents(store));
    storefronts = new InMemoryPublishedStorefronts();
    storefronts.publishAt('chez-sonde', registration.vendorId);
  });

  async function start(): Promise<void> {
    await new StartPaymentAccountRegistrationHandler(merchants, storefronts).execute(registration);
  }

  function processor(accounts: PaymentAccounts): CreatesPaymentAccounts {
    const commands = new FakeCommandGateway().handling(
      FailPaymentAccountRegistration,
      new FailPaymentAccountRegistrationHandler(merchants),
    );
    return new CreatesPaymentAccounts(
      new InMemoryPaymentAccountRequests(
        storefronts,
        new StorefrontAddresses('https://{subdomain}.marketmiam.test'),
        accounts,
        new RegistrationFailures(commands, clockAt('2026-11-16', NOW)),
      ),
    );
  }

  function subscribe(accounts: PaymentAccounts): ProcessorSubscription {
    return processorSubscription(store, processor(accounts), new InMemoryCheckpoint('creates-payment-accounts'));
  }

  processorContract('creates-payment-accounts', {
    store: () => store,
    processor: () => processor(new InMemoryPaymentAccounts()),
    examples: { PaymentAccountRegistrationStarted: () => start() },
  });

  it('creates the payment account for a started registration', async () => {
    const accounts = new InMemoryPaymentAccounts();
    await start();

    await subscribe(accounts).poll();

    expect(accounts.accountsMadeFor(registration.registrationId)).toEqual([InMemoryPaymentAccounts.accountIdFor(registration.registrationId)]);
  });

  it('creates the account at the vendor’s storefront as its business address', async () => {
    const accounts = new InMemoryPaymentAccounts();
    await start();

    await subscribe(accounts).poll();

    expect(accounts.businessUrlOf(InMemoryPaymentAccounts.accountIdFor(registration.registrationId))).toBe('https://chez-sonde.marketmiam.test/');
  });

  it('records the registration failed when Stripe refuses the account for good', async () => {
    const accounts = new InMemoryPaymentAccounts();
    await accounts.createFor({ ...requested, registrationId: new RegistrationId('another-registration') });
    await start();

    await subscribe(accounts).poll();

    expect(await store.load(merchantStream())).toEqual([
      expect.objectContaining(registrationStarted()),
      expect.objectContaining(registrationFailed()),
    ]);
  });

  it('records the registration failed when its storefront was erased before its account is created, making no account', async () => {
    const accounts = new InMemoryPaymentAccounts();
    await start();
    storefronts.erase(registration.vendorId);

    await subscribe(accounts).poll();

    expect(await store.load(merchantStream())).toEqual([
      expect.objectContaining(registrationStarted()),
      expect.objectContaining(registrationFailed()),
    ]);
    expect(accounts.accountsMadeFor(registration.registrationId)).toEqual([]);
  });

  it('tries the account again when Stripe gives no answer, rather than failing the registration', async () => {
    const accounts = new InMemoryPaymentAccounts();
    const subscription = subscribe(accounts);
    await start();

    accounts.goUnreachable();
    await expect(subscription.poll()).rejects.toThrow(PaymentAccountsUnreachableError);
    accounts.comeBack();
    await subscription.poll();

    expect(await store.load(merchantStream())).toEqual([expect.objectContaining(registrationStarted())]);
    expect(accounts.accountsMadeFor(registration.registrationId)).toEqual([InMemoryPaymentAccounts.accountIdFor(registration.registrationId)]);
  });
});
