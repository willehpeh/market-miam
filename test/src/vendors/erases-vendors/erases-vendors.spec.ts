import { InMemoryCheckpoint, InMemoryDataEncryptionKeyStore, InMemoryEventStore, ProcessorSubscription, KeyName, KeyShreddedError } from '@market-miam/event-sourcing';
import {
  EraseVendor,
  EraseVendorHandler,
  ErasesVendors,
  InMemorySubdomainRegistry,
  Vendors,
} from '@market-miam/vendors';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { processorSubscription } from '../../processor-subscription';
import { processorContract } from '../../processor.contract';

describe('Erases Vendors', () => {
  let store: InMemoryEventStore;
  let keys: InMemoryDataEncryptionKeyStore;
  let subdomains: InMemorySubdomainRegistry;
  let subscription: ProcessorSubscription;

  beforeEach(async () => {
    store = new InMemoryEventStore();
    keys = new InMemoryDataEncryptionKeyStore();
    subdomains = new InMemorySubdomainRegistry();
    subscription = processorSubscription(
      store,
      new ErasesVendors(keys, subdomains),
      new InMemoryCheckpoint('erases-vendors'),
    );
    store.seedWith('vendor-vendor-id', [{
      type: 'VendorRegistered',
      payload: { vendorId: 'vendor-id', registeredAt: '2026-09-01T08:00:00.000Z', email: 'marie@example.fr' },
      version: 1,
    }], { vendorId: 'vendor-id' });
    await keys.getOrCreateKeyFor(new KeyName('vendor-id'));
    await keys.getOrCreateKeyFor(new KeyName('vendor-id', 'legal'));
    await subdomains.register('chez-marie', 'vendor-id');
  });

  async function erase(): Promise<void> {
    await new EraseVendorHandler(new Vendors(new VendorScopedEvents(store)))
      .execute(new EraseVendor('vendor-id', '2026-10-04T09:00:00.000Z'));
    await subscription.poll();
  }

  processorContract('erases-vendors', {
    store: () => store,
    processor: () => new ErasesVendors(keys, subdomains),
    examples: {
      VendorErased: () => new EraseVendorHandler(new Vendors(new VendorScopedEvents(store))).execute(new EraseVendor('vendor-id', '2026-10-04T09:00:00.000Z')),
    },
  });

  it("shreds the erased vendor's key", async () => {
    await erase();

    await expect(keys.getOrCreateKeyFor(new KeyName('vendor-id'))).rejects.toThrow(KeyShreddedError);
  });

  it('keeps their legal identity key until five years after the erasure, then lets it go', async () => {
    await erase();

    await keys.shredDue(new Date('2031-10-04T08:59:59.999Z'));
    await expect(keys.getOrCreateKeyFor(new KeyName('vendor-id', 'legal'))).resolves.toBeDefined();
    await keys.shredDue(new Date('2031-10-04T09:00:00.000Z'));
    await expect(keys.getOrCreateKeyFor(new KeyName('vendor-id', 'legal'))).rejects.toThrow(KeyShreddedError);
  });

  it('frees their subdomain', async () => {
    await erase();

    expect(await subdomains.vendorFor('chez-marie')).toBeUndefined();
  });
});
