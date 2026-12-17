import { beforeEach, describe, expect, it } from 'vitest';
import { DataEncryptionKeyStore, DecryptionKey, KeyName, SHREDDED } from '@market-miam/event-sourcing';

class KeyShreddedError extends Error {}

const text = 'personal data';
const bound = Buffer.from('contract');

export function dataKeysContract(name: string, create: () => DataEncryptionKeyStore): void {
  describe(`DataEncryptionKeyStore contract: ${name}`, () => {
    let keys: DataEncryptionKeyStore;
    const vendor1 = new KeyName('vendor-1');
    const vendor2 = new KeyName('vendor-2');
    const legal = new KeyName('vendor-1', 'legal');

    beforeEach(() => {
      keys = create();
    });

    async function encryptedUnder(key: KeyName): Promise<string> {
      return (await keys.getOrCreateKeyFor(key)).encrypt(text, bound);
    }

    async function found(key: KeyName): Promise<DecryptionKey> {
      return (await keys.findKeysFor([key])).keyFor(key);
    }

    it('mints a key that decrypts what it encrypted', async () => {
      const minted = await keys.getOrCreateKeyFor(vendor1);

      expect(minted.decrypt(minted.encrypt(text, bound), bound)).toBe(text);
    });

    it('returns the same key on repeated getOrCreate for one subject', async () => {
      const encrypted = await encryptedUnder(vendor1);

      expect((await keys.getOrCreateKeyFor(vendor1)).decrypt(encrypted, bound)).toBe(text);
    });

    it('mints distinct keys for distinct subjects', async () => {
      const encrypted = await encryptedUnder(vendor1);
      const other = await keys.getOrCreateKeyFor(vendor2);

      expect(() => other.decrypt(encrypted, bound)).toThrow();
    });

    it('finds a shredded key for a subject that has none', async () => {
      const encrypted = await encryptedUnder(vendor1);

      expect((await found(new KeyName('unknown'))).decrypt(encrypted, bound)).toBe(SHREDDED);
    });

    it('finds the minted key', async () => {
      const encrypted = await encryptedUnder(vendor1);

      expect((await found(vendor1)).decrypt(encrypted, bound)).toBe(text);
    });

    it('finds a shredded key once it is shredded', async () => {
      const encrypted = await encryptedUnder(vendor1);

      await keys.shred(vendor1);

      expect((await found(vendor1)).decrypt(encrypted, bound)).toBe(SHREDDED);
    });

    it('finds the keys of several subjects at once, shredded for those it has none for or shredded', async () => {
      const vendor3 = new KeyName('vendor-3');
      const unknown = new KeyName('unknown');
      const first = await encryptedUnder(vendor1);
      const second = await encryptedUnder(vendor2);
      const third = await encryptedUnder(vendor3);
      await keys.shred(vendor3);

      const all = await keys.findKeysFor([vendor1, vendor2, vendor3, unknown, vendor1]);

      expect(all.keyFor(vendor1).decrypt(first, bound)).toBe(text);
      expect(all.keyFor(vendor2).decrypt(second, bound)).toBe(text);
      expect(all.keyFor(vendor3).decrypt(third, bound)).toBe(SHREDDED);
      expect(all.keyFor(unknown).decrypt(first, bound)).toBe(SHREDDED);
    });

    it('refuses to mint a fresh key for a shredded subject', async () => {
      const encrypted = await encryptedUnder(vendor1);
      await keys.shred(vendor1);

      await expect(keys.getOrCreateKeyFor(vendor1)).rejects.toThrow(KeyShreddedError);
      expect((await found(vendor1)).decrypt(encrypted, bound)).toBe(SHREDDED);
    });

    it('keeps a key scheduled for shredding until its date', async () => {
      const encrypted = await encryptedUnder(legal);
      await keys.scheduleShred(legal, new Date('2031-06-23T09:00:00.000Z'));

      await keys.shredDue(new Date('2031-06-23T08:59:59.999Z'));

      expect((await found(legal)).decrypt(encrypted, bound)).toBe(text);
    });

    it('shreds a scheduled key once its date has come', async () => {
      const encrypted = await encryptedUnder(legal);
      await keys.scheduleShred(legal, new Date('2031-06-23T09:00:00.000Z'));

      await keys.shredDue(new Date('2031-06-23T09:00:00.000Z'));

      expect((await found(legal)).decrypt(encrypted, bound)).toBe(SHREDDED);
      await expect(keys.getOrCreateKeyFor(legal)).rejects.toThrow(/shredded/);
    });

    it('leaves unscheduled keys to the sweep untouched', async () => {
      const encrypted = await encryptedUnder(vendor1);

      await keys.shredDue(new Date('2099-01-01T00:00:00.000Z'));

      expect((await found(vendor1)).decrypt(encrypted, bound)).toBe(text);
    });

    it('shredding a subject with no key is a no-op', async () => {
      await expect(keys.shred(new KeyName('never-existed'))).resolves.toBeUndefined();
    });
  });
}
