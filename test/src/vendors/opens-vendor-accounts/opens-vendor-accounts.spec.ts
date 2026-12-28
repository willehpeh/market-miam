import { DomainEvent, InMemoryCheckpoint, InMemoryEventStore } from '@market-miam/event-sourcing';
import {
  AccountOpening,
  EraseVendor,
  EraseVendorHandler,
  InMemoryVendorAccounts,
  InviteVendor,
  OpensVendorAccounts,
  RecordVendorAccountOpened,
  RecordVendorAccountOpenedHandler,
  VendorAccounts,
  Vendors,
} from '@market-miam/vendors';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { clockAt } from '../../clock-at';
import { FakeCommandGateway } from '../../fake-command-gateway';
import { TestInviteVendor } from '../invite-vendor/test-data';
import { vendorAccountOpened, vendorErased, vendorInvited, vendorStream } from '../vendor-events';
import { processorContract } from '../../processor.contract';
import { processorSubscription } from '../../processor-subscription';

const NOW = '2026-11-11T09:00:05.000Z';

class StubVendorAccounts implements VendorAccounts {
  constructor(private readonly opening: AccountOpening) {}

  openFor(): Promise<AccountOpening> {
    return Promise.resolve(this.opening);
  }

  closeFor(): Promise<void> {
    return Promise.resolve();
  }
}

describe('Opens Vendor Accounts', () => {
  let store: InMemoryEventStore;
  let accounts: InMemoryVendorAccounts;

  beforeEach(() => {
    store = new InMemoryEventStore();
    accounts = new InMemoryVendorAccounts();
  });

  const vendors = (): Vendors => new Vendors(new VendorScopedEvents(store));

  const commands = () =>
    new FakeCommandGateway()
      .handling(RecordVendorAccountOpened, new RecordVendorAccountOpenedHandler(vendors()))
      .handling(EraseVendor, new EraseVendorHandler(vendors()));

  const invited = ({ vendorId, invitedAt, email }: InviteVendor) => vendorInvited(vendorId, { invitedAt, email });

  function given(invitation: InviteVendor, ...later: DomainEvent[]): void {
    store.seedWith(vendorStream(invitation.vendorId), [invited(invitation), ...later], { vendorId: invitation.vendorId });
  }

  async function process(using: VendorAccounts = accounts): Promise<void> {
    await processorSubscription(
      store,
      new OpensVendorAccounts(vendors(), using, commands(), clockAt('2026-11-11', NOW)),
      new InMemoryCheckpoint('opens-vendor-accounts'),
    ).poll();
  }

  processorContract('opens-vendor-accounts', {
    store: () => store,
    processor: () => new OpensVendorAccounts(vendors(), accounts, commands(), clockAt('2026-11-11', NOW)),
    examples: { VendorInvited: () => given(TestInviteVendor.valid()) },
  });

  it('opens an account for an invited vendor', async () => {
    const invitation = TestInviteVendor.valid();

    given(invitation);
    await process();

    expect(accounts.all()).toEqual([{ vendorId: invitation.vendorId, email: invitation.email }]);
  });

  // When the vendor could first sign in, kept after Auth0's own logs have faded (ADR 0063).
  it("records the invited vendor's account opened", async () => {
    const invitation = TestInviteVendor.valid();

    given(invitation);
    await process();

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: vendorStream(invitation.vendorId), ...vendorAccountOpened(invitation.vendorId, NOW) }),
    ]);
  });

  // The invitation lost a race for its address: it can never become an account (ADR 0060).
  it("erases an invitation whose email already has another vendor's account", async () => {
    const invitation = TestInviteVendor.valid();
    accounts = new InMemoryVendorAccounts([{ email: invitation.email, vendorId: 'another-vendor' }]);

    given(invitation);
    await process();

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: vendorStream(invitation.vendorId), ...vendorErased(invitation.vendorId, NOW) }),
    ]);
  });

  // Retried, it would fail forever and hold up every invitation behind it.
  it('erases an invitation whose address Auth0 refuses', async () => {
    const invitation = TestInviteVendor.valid();
    given(invitation);

    await process(new StubVendorAccounts('email-refused'));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ streamId: vendorStream(invitation.vendorId), ...vendorErased(invitation.vendorId, NOW) }),
    ]);
  });

  // Erasure destroyed the email's key before the processor reached the invitation (ADR 0058).
  it('skips a vendor erased before their account was opened', async () => {
    const invitation = TestInviteVendor.valid();
    given(invitation, vendorErased(invitation.vendorId, '2026-11-11T09:00:01.000Z'));

    await process();

    expect(accounts.all()).toEqual([]);
    expect(store.newEvents()).toEqual([]);
  });
});
