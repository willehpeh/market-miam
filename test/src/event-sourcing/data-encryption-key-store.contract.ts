import { beforeEach, describe, expect, it } from 'vitest';
import { DataEncryptionKeyStore, KeyName } from '@market-miam/event-sourcing';

export function dataKeysContract(name: string, create: () => DataEncryptionKeyStore): void {
  describe(`DataEncryptionKeyStore contract: ${name}`, () => {
    let keys: DataEncryptionKeyStore;

    beforeEach(() => {
      keys = create();
    });

    it('mints a 32-byte key on first request for a subject', async () => {
      expect(await keys.getOrCreateKeyFor(new KeyName('vendor-1'))).toHaveLength(32);
    });

    it('returns the same key on repeated getOrCreate for one subject', async () => {
      const first = await keys.getOrCreateKeyFor(new KeyName('vendor-1'));
      const second = await keys.getOrCreateKeyFor(new KeyName('vendor-1'));
      expect(second.equals(first)).toBe(true);
    });

    it('mints distinct keys for distinct subjects', async () => {
      const a = await keys.getOrCreateKeyFor(new KeyName('vendor-1'));
      const b = await keys.getOrCreateKeyFor(new KeyName('vendor-2'));
      expect(b.equals(a)).toBe(false);
    });

    it('finds no key for a subject that has none', async () => {
      expect((await keys.findKeysFor([new KeyName('unknown')])).has('unknown')).toBe(false);
    });

    it('finds the minted key', async () => {
      const minted = await keys.getOrCreateKeyFor(new KeyName('vendor-1'));
      expect((await keys.findKeysFor([new KeyName('vendor-1')])).get('vendor-1')?.equals(minted)).toBe(true);
    });

    it('finds no key once it is shredded', async () => {
      await keys.getOrCreateKeyFor(new KeyName('vendor-1'));
      await keys.shred(new KeyName('vendor-1'));
      expect((await keys.findKeysFor([new KeyName('vendor-1')])).has('vendor-1')).toBe(false);
    });

    it('finds the keys of several subjects at once, leaving out those it has none for or shredded', async () => {
      const first = await keys.getOrCreateKeyFor(new KeyName('vendor-1'));
      const second = await keys.getOrCreateKeyFor(new KeyName('vendor-2'));
      await keys.getOrCreateKeyFor(new KeyName('vendor-3'));
      await keys.shred(new KeyName('vendor-3'));

      const found = await keys.findKeysFor([new KeyName('vendor-1'), new KeyName('vendor-2'), new KeyName('vendor-3'), new KeyName('unknown'), new KeyName('vendor-1')]);

      expect([...found.keys()].sort()).toEqual(['vendor-1', 'vendor-2']);
      expect(found.get('vendor-1')?.equals(first)).toBe(true);
      expect(found.get('vendor-2')?.equals(second)).toBe(true);
    });

    it('refuses to mint a fresh key for a shredded subject', async () => {
      await keys.getOrCreateKeyFor(new KeyName('vendor-1'));
      await keys.shred(new KeyName('vendor-1'));

      await expect(keys.getOrCreateKeyFor(new KeyName('vendor-1'))).rejects.toThrow(/shredded/);
      expect((await keys.findKeysFor([new KeyName('vendor-1')])).has('vendor-1')).toBe(false);
    });

    it('keeps a key scheduled for shredding until its date', async () => {
      const minted = await keys.getOrCreateKeyFor(new KeyName('vendor-1', 'legal'));
      await keys.scheduleShred(new KeyName('vendor-1', 'legal'), new Date('2031-06-23T09:00:00.000Z'));

      await keys.shredDue(new Date('2031-06-23T08:59:59.999Z'));

      expect((await keys.findKeysFor([new KeyName('vendor-1', 'legal')])).get('vendor-1:legal')?.equals(minted)).toBe(true);
    });

    it('shreds a scheduled key once its date has come', async () => {
      await keys.getOrCreateKeyFor(new KeyName('vendor-1', 'legal'));
      await keys.scheduleShred(new KeyName('vendor-1', 'legal'), new Date('2031-06-23T09:00:00.000Z'));

      await keys.shredDue(new Date('2031-06-23T09:00:00.000Z'));

      expect((await keys.findKeysFor([new KeyName('vendor-1', 'legal')])).has('vendor-1:legal')).toBe(false);
      await expect(keys.getOrCreateKeyFor(new KeyName('vendor-1', 'legal'))).rejects.toThrow(/shredded/);
    });

    it('leaves unscheduled keys to the sweep untouched', async () => {
      const minted = await keys.getOrCreateKeyFor(new KeyName('vendor-1'));

      await keys.shredDue(new Date('2099-01-01T00:00:00.000Z'));

      expect((await keys.findKeysFor([new KeyName('vendor-1')])).get('vendor-1')?.equals(minted)).toBe(true);
    });

    it('shredding a subject with no key is a no-op', async () => {
      await expect(keys.shred(new KeyName('never-existed'))).resolves.toBeUndefined();
    });
  });
}
