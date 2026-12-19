import { beforeEach, describe, expect, it } from 'vitest';
import { LocalDate } from '@market-miam/common';
import { SHREDDED } from '@market-miam/event-sourcing';
import { MarketDayKeyStore, VendorMarketDay } from '@market-miam/ordering';

const day = (date: string): VendorMarketDay => VendorMarketDay.from({ vendorId: 'vendor-id', marketId: 'market-id', date });
const text = 'personal data';
const bound = Buffer.from('contract');

export function marketDayKeyStoreContract(name: string, create: () => MarketDayKeyStore): void {
  describe(`MarketDayKeyStore contract: ${name}`, () => {
    let keys: MarketDayKeyStore;

    beforeEach(() => {
      keys = create();
    });

    async function encryptedOn(date: string): Promise<string> {
      return (await keys.getOrCreateKeyFor(day(date))).encrypt(text, bound);
    }

    it('finds the key it minted for a market day', async () => {
      const encrypted = await encryptedOn('2026-11-21');

      const found = await keys.findKeysFor([day('2026-11-21')]);

      expect(found.keyFor(day('2026-11-21')).decrypt(encrypted, bound)).toBe(text);
    });

    it('returns the same key when asked again for a market day', async () => {
      const encrypted = await encryptedOn('2026-11-21');

      expect((await keys.getOrCreateKeyFor(day('2026-11-21'))).decrypt(encrypted, bound)).toBe(text);
    });

    it('finds the keys of several market days at once, a shredded key for a day it has none for', async () => {
      const first = await encryptedOn('2026-11-20');
      const second = await encryptedOn('2026-11-21');

      const found = await keys.findKeysFor([day('2026-11-20'), day('2026-11-21'), day('2026-11-22')]);

      expect(found.keyFor(day('2026-11-20')).decrypt(first, bound)).toBe(text);
      expect(found.keyFor(day('2026-11-21')).decrypt(second, bound)).toBe(text);
      expect(found.keyFor(day('2026-11-22')).decrypt(first, bound)).toBe(SHREDDED);
    });

    it('deletes the keys of market days before a date, keeping that date’s', async () => {
      const before = await encryptedOn('2026-11-20');
      const onTheDate = await encryptedOn('2026-11-21');

      await keys.deleteBefore(new LocalDate('2026-11-21'));

      const found = await keys.findKeysFor([day('2026-11-20'), day('2026-11-21')]);
      expect(found.keyFor(day('2026-11-20')).decrypt(before, bound)).toBe(SHREDDED);
      expect(found.keyFor(day('2026-11-21')).decrypt(onTheDate, bound)).toBe(text);
    });
  });
}
