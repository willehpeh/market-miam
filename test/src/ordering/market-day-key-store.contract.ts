import { beforeEach, describe, expect, it } from 'vitest';
import { LocalDate } from '@market-miam/common';
import { MarketDayKeyStore, VendorMarketDay } from '@market-miam/ordering';

const day = (date: string): VendorMarketDay => VendorMarketDay.from({ vendorId: 'vendor-id', marketId: 'market-id', date });

export function marketDayKeyStoreContract(name: string, create: () => MarketDayKeyStore): void {
  describe(`MarketDayKeyStore contract: ${name}`, () => {
    let keys: MarketDayKeyStore;

    beforeEach(() => {
      keys = create();
    });

    it('finds the key it minted for a market day', async () => {
      const minted = await keys.getOrCreateKeyFor(day('2026-11-21'));

      const found = await keys.findKeysFor([day('2026-11-21')]);

      expect(minted).toHaveLength(32);
      expect(found.get(day('2026-11-21').id())?.equals(minted)).toBe(true);
    });

    it('returns the same key when asked again for a market day', async () => {
      const minted = await keys.getOrCreateKeyFor(day('2026-11-21'));

      await expect(keys.getOrCreateKeyFor(day('2026-11-21'))).resolves.toEqual(minted);
    });

    it('finds the keys of several market days at once, leaving out a day it has none for', async () => {
      const first = await keys.getOrCreateKeyFor(day('2026-11-20'));
      const second = await keys.getOrCreateKeyFor(day('2026-11-21'));

      const found = await keys.findKeysFor([day('2026-11-20'), day('2026-11-21'), day('2026-11-22')]);

      expect(found).toEqual(new Map([[day('2026-11-20').id(), first], [day('2026-11-21').id(), second]]));
    });

    it('deletes the keys of market days before a date, keeping that date’s', async () => {
      await keys.getOrCreateKeyFor(day('2026-11-20'));
      await keys.getOrCreateKeyFor(day('2026-11-21'));

      await keys.deleteBefore(new LocalDate('2026-11-21'));

      const found = await keys.findKeysFor([day('2026-11-20'), day('2026-11-21')]);
      expect([...found.keys()]).toEqual([day('2026-11-21').id()]);
    });
  });
}
