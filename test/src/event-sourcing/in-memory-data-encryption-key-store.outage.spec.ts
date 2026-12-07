import { describe, expect, it } from 'vitest';
import { DataEncryptionKeyStoreUnreachableError, InMemoryDataEncryptionKeyStore } from '@market-miam/event-sourcing';

describe('InMemoryDataEncryptionKeyStore outage', () => {
  it('refuses every call while unreachable', async () => {
    const keys = new InMemoryDataEncryptionKeyStore();

    keys.goUnreachable();

    await expect(keys.getOrCreateKeyFor('subject-1')).rejects.toThrow(DataEncryptionKeyStoreUnreachableError);
    await expect(keys.findKeysFor(['subject-1'])).rejects.toThrow(DataEncryptionKeyStoreUnreachableError);
    await expect(keys.shred('subject-1')).rejects.toThrow(DataEncryptionKeyStoreUnreachableError);
    await expect(keys.scheduleShred('subject-1', new Date())).rejects.toThrow(DataEncryptionKeyStoreUnreachableError);
    await expect(keys.shredDue(new Date())).rejects.toThrow(DataEncryptionKeyStoreUnreachableError);
  });

  it('answers again once it has come back', async () => {
    const keys = new InMemoryDataEncryptionKeyStore();
    const key = await keys.getOrCreateKeyFor('subject-1');

    keys.goUnreachable();
    keys.comeBack();

    expect((await keys.findKeysFor(['subject-1'])).get('subject-1')).toEqual(key);
  });
});
