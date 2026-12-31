import { beforeEach, describe, expect, it } from 'vitest';
import { MerchantViews, MerchantViewStore } from '@market-miam/ordering';
import { VendorId } from '@market-miam/shared-kernel';

type Store = MerchantViews & MerchantViewStore;

export function merchantViewsContract(name: string, create: () => Store): void {
  describe(`MerchantViews contract: ${name}`, () => {
    let store: Store;

    beforeEach(() => {
      store = create();
    });

    const openedFor = async (vendorId: string): Promise<void> => {
      await store.startRegistration(new VendorId(vendorId));
      await store.confirmRegistration(new VendorId(vendorId));
    };

    it('has no view of an unknown vendor', async () => {
      expect(await store.findByVendor(new VendorId('nobody'))).toBeUndefined();
    });

    it('says a merchant who started a registration cannot take payments yet', async () => {
      await store.startRegistration(new VendorId('v1'));

      expect(await store.findByVendor(new VendorId('v1'))).toEqual({ canTakePayments: false, registration: 'started', awaitingDetails: false });
    });

    it('says a merchant whose registration failed cannot take payments', async () => {
      await store.startRegistration(new VendorId('v1'));

      await store.failRegistration(new VendorId('v1'));

      expect(await store.findByVendor(new VendorId('v1'))).toEqual({ canTakePayments: false, registration: 'failed', awaitingDetails: false });
    });

    it('says a merchant who retries a failed registration has started again', async () => {
      await store.startRegistration(new VendorId('v1'));
      await store.failRegistration(new VendorId('v1'));

      await store.startRegistration(new VendorId('v1'));

      expect(await store.findByVendor(new VendorId('v1'))).toEqual({ canTakePayments: false, registration: 'started', awaitingDetails: false });
    });

    it('says a merchant whose registration is confirmed cannot take payments yet', async () => {
      await store.startRegistration(new VendorId('v1'));

      await store.confirmRegistration(new VendorId('v1'));

      expect(await store.findByVendor(new VendorId('v1'))).toEqual({ canTakePayments: false, registration: 'confirmed', awaitingDetails: true });
    });

    it('says an enabled merchant can take payments and keeps their confirmed registration', async () => {
      await openedFor('v1');

      await store.enable(new VendorId('v1'));

      expect(await store.findByVendor(new VendorId('v1'))).toEqual({ canTakePayments: true, registration: 'confirmed', awaitingDetails: true });
    });

    it('says a disabled merchant cannot take payments and keeps their confirmed registration', async () => {
      await openedFor('v1');
      await store.enable(new VendorId('v1'));

      await store.disable(new VendorId('v1'));

      expect(await store.findByVendor(new VendorId('v1'))).toEqual({ canTakePayments: false, registration: 'confirmed', awaitingDetails: true });
    });

    it('says a merchant enabled again can take payments', async () => {
      await openedFor('v1');
      await store.enable(new VendorId('v1'));
      await store.disable(new VendorId('v1'));

      await store.enable(new VendorId('v1'));

      expect(await store.findByVendor(new VendorId('v1'))).toEqual({ canTakePayments: true, registration: 'confirmed', awaitingDetails: true });
    });

    it('says nothing awaits a merchant once they have provided their details', async () => {
      await openedFor('v1');

      await store.provideDetails(new VendorId('v1'));

      expect(await store.findByVendor(new VendorId('v1'))).toEqual({ canTakePayments: false, registration: 'confirmed', awaitingDetails: false });
    });

    it('says a merchant awaits details again once Stripe asks for more', async () => {
      await openedFor('v1');
      await store.provideDetails(new VendorId('v1'));

      await store.awaitDetails(new VendorId('v1'));

      expect(await store.findByVendor(new VendorId('v1'))).toEqual({ canTakePayments: false, registration: 'confirmed', awaitingDetails: true });
    });

    it('keeps each merchant apart', async () => {
      await openedFor('v1');
      await openedFor('v2');
      await store.enable(new VendorId('v1'));
      await store.enable(new VendorId('v2'));

      await store.disable(new VendorId('v2'));

      expect(await store.findByVendor(new VendorId('v1'))).toEqual({ canTakePayments: true, registration: 'confirmed', awaitingDetails: true });
      expect(await store.findByVendor(new VendorId('v2'))).toEqual({ canTakePayments: false, registration: 'confirmed', awaitingDetails: true });
    });

    it('clear forgets every merchant', async () => {
      await openedFor('v1');
      await store.enable(new VendorId('v1'));
      await store.startRegistration(new VendorId('v2'));

      await store.clear();

      expect(await store.findByVendor(new VendorId('v1'))).toBeUndefined();
      expect(await store.findByVendor(new VendorId('v2'))).toBeUndefined();
    });
  });
}
