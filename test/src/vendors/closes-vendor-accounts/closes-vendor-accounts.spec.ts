import { InMemoryCheckpoint, InMemoryEventStore } from '@market-miam/event-sourcing';
import {
  ClosesVendorAccounts,
  InMemoryVendorAccounts,
  RecordVendorAccountClosed,
  RecordVendorAccountClosedHandler,
  Vendors,
} from '@market-miam/vendors';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { FakeCommandGateway } from '../../fake-command-gateway';
import { vendorAccountClosed, vendorErased, vendorRegistered, vendorStream } from '../vendor-events';
import { processorSubscription } from '../../processor-subscription';
import { processorContract } from '../../processor.contract';

const NOW = '2026-11-14T09:00:05.000Z';

describe('Closes Vendor Accounts', () => {
  let store: InMemoryEventStore;
  let accounts: InMemoryVendorAccounts;

  beforeEach(() => {
    store = new InMemoryEventStore();
  });

  const vendors = (): Vendors => new Vendors(new VendorScopedEvents(store));

  const erased = (): void =>
    store.seedWith(vendorStream(), [vendorRegistered(), vendorErased('vendor-id', '2026-11-14T09:00:00.000Z')], { vendorId: 'vendor-id' });

  async function process(): Promise<void> {
    await processorSubscription(
      store,
      new ClosesVendorAccounts(
        accounts,
        new FakeCommandGateway().handling(RecordVendorAccountClosed, new RecordVendorAccountClosedHandler(vendors())),
        clockAt('2026-11-14', NOW),
      ),
      new InMemoryCheckpoint('closes-vendor-accounts'),
    ).poll();
  }

  processorContract('closes-vendor-accounts', {
    store: () => store,
    processor: () =>
      new ClosesVendorAccounts(
        new InMemoryVendorAccounts([{ email: 'vendor@domain.com', vendorId: 'vendor-id' }]),
        new FakeCommandGateway().handling(RecordVendorAccountClosed, new RecordVendorAccountClosedHandler(vendors())),
        clockAt('2026-11-14', NOW),
      ),
    examples: { VendorErased: () => erased() },
  });

  it("closes an erased vendor's account", async () => {
    accounts = new InMemoryVendorAccounts([{ email: 'vendor@domain.com', vendorId: 'vendor-id' }]);
    erased();
    await process();

    expect(accounts.all()).toEqual([]);
  });

  // The proof the erasure finished, kept after Auth0's own logs have faded (ADR 0063).
  it("records the erased vendor's account closed", async () => {
    accounts = new InMemoryVendorAccounts([{ email: 'vendor@domain.com', vendorId: 'vendor-id' }]);
    erased();
    await process();

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: vendorStream(), ...vendorAccountClosed('vendor-id', NOW) }),
    ]);
  });
});
