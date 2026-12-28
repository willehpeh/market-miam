import { InMemoryCheckpoint, InMemoryEventStore, ProcessorSubscription } from '@market-miam/event-sourcing';
import {
  ChecksPaymentAccounts,
  InMemoryPaymentAccounts,
  Merchants,
  ObservePaymentAccount,
  ObservePaymentAccountHandler,
  PaymentAccounts,
} from '@market-miam/ordering';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { FakeCommandGateway } from '../../fake-command-gateway';
import { merchantStream, registrationConfirmed, registrationStarted } from '../merchant-events';
import { noticeStream, updateDetected } from '../notice-events';
import { TestDetectPaymentAccountUpdate } from '../detect-payment-account-update/test-data';
import { TestStartPaymentAccountRegistration } from '../start-payment-account-registration/test-data';
import { processorSubscription } from '../../processor-subscription';
import { processorContract } from '../../processor.contract';

const NOW = '2026-11-16T09:01:00.000Z';

const registration = TestStartPaymentAccountRegistration.valid();
const noticed = TestDetectPaymentAccountUpdate.valid();
const account = {
  accountId: noticed.accountId,
  vendorId: registration.vendorId,
  registrationId: registration.registrationId,
};

describe('Checks Payment Accounts', () => {
  let store: InMemoryEventStore;
  let merchants: Merchants;

  beforeEach(() => {
    store = new InMemoryEventStore();
    merchants = new Merchants(new VendorScopedEvents(store));
  });

  function processor(accounts: PaymentAccounts): ChecksPaymentAccounts {
    const commands = new FakeCommandGateway().handling(ObservePaymentAccount, new ObservePaymentAccountHandler(merchants));
    return new ChecksPaymentAccounts(accounts, commands, clockAt('2026-11-16', NOW));
  }

  function subscribe(accounts: PaymentAccounts): ProcessorSubscription {
    return processorSubscription(store, processor(accounts), new InMemoryCheckpoint('checks-payment-accounts'));
  }

  processorContract('checks-payment-accounts', {
    store: () => store,
    processor: () => processor(new InMemoryPaymentAccounts([account])),
    examples: {
      PaymentAccountUpdateDetected: () => {
        store.seedWith(merchantStream(), [registrationStarted()], { vendorId: registration.vendorId });
        store.seedWith(noticeStream(), [updateDetected()]);
      },
    },
  });

  it('confirms the registration of the vendor whose account Stripe noticed', async () => {
    store.seedWith(merchantStream(), [registrationStarted()], { vendorId: registration.vendorId });
    store.seedWith(noticeStream(), [updateDetected()]);

    await subscribe(new InMemoryPaymentAccounts([account])).poll();

    expect(await store.load(merchantStream())).toEqual([
      expect.objectContaining(registrationStarted()),
      expect.objectContaining(registrationConfirmed()),
    ]);
  });

  it('moves past a notice naming what is no payment account, to the next one', async () => {
    store.seedWith(merchantStream(), [registrationStarted()], { vendorId: registration.vendorId });
    store.seedWith(noticeStream('evt_test_0'), [updateDetected({ noticeId: 'evt_test_0', accountId: 'person_test_1' })]);
    store.seedWith(noticeStream(), [updateDetected()]);

    await subscribe(new InMemoryPaymentAccounts([account])).poll();

    expect(await store.load(merchantStream())).toEqual([
      expect.objectContaining(registrationStarted()),
      expect.objectContaining(registrationConfirmed()),
    ]);
  });
});
