import { describe, expect, it } from 'vitest';
import { DataEncryptionKeyStoreUnreachableError, InMemoryDataEncryptionKeyStore, KeyName } from '@market-miam/event-sourcing';

describe('InMemoryDataEncryptionKeyStore outage', () => {
  it('refuses every call while unreachable', async () => {
    const keys = new InMemoryDataEncryptionKeyStore();

    keys.goUnreachable();

    await expect(keys.getOrCreateKeyFor(new KeyName('subject-1'))).rejects.toThrow(DataEncryptionKeyStoreUnreachableError);
    await expect(keys.findKeysFor([new KeyName('subject-1')])).rejects.toThrow(DataEncryptionKeyStoreUnreachableError);
    await expect(keys.shred(new KeyName('subject-1'))).rejects.toThrow(DataEncryptionKeyStoreUnreachableError);
    await expect(keys.scheduleShred(new KeyName('subject-1'), new Date())).rejects.toThrow(DataEncryptionKeyStoreUnreachableError);
    await expect(keys.shredDue(new Date())).rejects.toThrow(DataEncryptionKeyStoreUnreachableError);
  });

  it('answers again once it has come back', async () => {
    const keys = new InMemoryDataEncryptionKeyStore();
    const encrypted = (await keys.getOrCreateKeyFor(new KeyName('subject-1'))).encrypt('personal data', Buffer.from('outage'));

    keys.goUnreachable();
    keys.comeBack();

    const found = (await keys.findKeysFor([new KeyName('subject-1')])).keyFor(new KeyName('subject-1'));
    expect(found.decrypt(encrypted, Buffer.from('outage'))).toBe('personal data');
  });
});
