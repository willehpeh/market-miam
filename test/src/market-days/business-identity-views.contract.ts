import { beforeEach, describe, expect, it } from 'vitest';
import { BusinessIdentityViews, BusinessIdentityViewStore } from '@market-miam/market-days';

type Store = BusinessIdentityViews & BusinessIdentityViewStore;

export function businessIdentityViewsContract(name: string, create: () => Store): void {
  describe(`BusinessIdentityViews contract: ${name}`, () => {
    let store: Store;

    beforeEach(() => {
      store = create();
    });

    it('has no business identity for an unknown vendor', async () => {
      expect(await store.findByVendor('nobody')).toBeUndefined();
    });

    it('records the time an identity is first given', async () => {
      await store.recordIdentity('v1', 'identity-a', '2026-11-12T09:00:00.000Z');

      expect(await store.findByVendor('v1')).toEqual({ changedAt: '2026-11-12T09:00:00.000Z' });
    });

    it('keeps the time when the same identity is given again', async () => {
      await store.recordIdentity('v1', 'identity-a', '2026-11-12T09:00:00.000Z');

      await store.recordIdentity('v1', 'identity-a', '2026-12-13T10:00:00.000Z');

      expect(await store.findByVendor('v1')).toEqual({ changedAt: '2026-11-12T09:00:00.000Z' });
    });

    it('records the time a different identity is given', async () => {
      await store.recordIdentity('v1', 'identity-a', '2026-11-12T09:00:00.000Z');

      await store.recordIdentity('v1', 'identity-b', '2026-12-13T10:00:00.000Z');

      expect(await store.findByVendor('v1')).toEqual({ changedAt: '2026-12-13T10:00:00.000Z' });
    });

    it('records the time a name is first given', async () => {
      await store.recordName('v1', 'name-a', '2026-11-10T09:00:00.000Z');

      expect(await store.findByVendor('v1')).toEqual({ changedAt: '2026-11-10T09:00:00.000Z' });
    });

    it('keeps the time when the same name is given again', async () => {
      await store.recordName('v1', 'name-a', '2026-11-10T09:00:00.000Z');
      await store.recordIdentity('v1', 'identity-a', '2026-11-12T09:00:00.000Z');

      await store.recordName('v1', 'name-a', '2026-12-13T10:00:00.000Z');

      expect(await store.findByVendor('v1')).toEqual({ changedAt: '2026-11-12T09:00:00.000Z' });
    });

    it('records the time a different name is given', async () => {
      await store.recordIdentity('v1', 'identity-a', '2026-11-12T09:00:00.000Z');

      await store.recordName('v1', 'name-b', '2026-12-13T10:00:00.000Z');

      expect(await store.findByVendor('v1')).toEqual({ changedAt: '2026-12-13T10:00:00.000Z' });
    });

    it('records no time for a change given without one', async () => {
      await store.recordIdentity('v1', 'identity-a', null);

      expect(await store.findByVendor('v1')).toEqual({ changedAt: null });
    });

    it("remove drops one vendor's business identity and leaves the others", async () => {
      await store.recordIdentity('v1', 'identity-a', '2026-11-12T09:00:00.000Z');
      await store.recordIdentity('v2', 'identity-a', '2026-11-12T09:00:00.000Z');

      await store.remove('v1');

      expect(await store.findByVendor('v1')).toBeUndefined();
      expect(await store.findByVendor('v2')).toEqual({ changedAt: '2026-11-12T09:00:00.000Z' });
    });

    it('clear empties the store', async () => {
      await store.recordIdentity('v1', 'identity-a', '2026-11-12T09:00:00.000Z');

      await store.clear();

      expect(await store.findByVendor('v1')).toBeUndefined();
    });
  });
}
