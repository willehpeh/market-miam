import { describe, expect, it } from 'vitest';
import { DataKeysUnreachableError, InMemoryDataKeys } from '@market-miam/event-sourcing';

describe('InMemoryDataKeys outage', () => {
  it('refuses every call while unreachable', async () => {
    const keys = new InMemoryDataKeys();

    keys.goUnreachable();

    await expect(keys.getOrCreateKeyFor('subject-1')).rejects.toThrow(DataKeysUnreachableError);
    await expect(keys.findKeyFor('subject-1')).rejects.toThrow(DataKeysUnreachableError);
    await expect(keys.shred('subject-1')).rejects.toThrow(DataKeysUnreachableError);
    await expect(keys.scheduleShred('subject-1', new Date())).rejects.toThrow(DataKeysUnreachableError);
    await expect(keys.shredDue(new Date())).rejects.toThrow(DataKeysUnreachableError);
  });

  it('answers again once it has come back', async () => {
    const keys = new InMemoryDataKeys();
    const key = await keys.getOrCreateKeyFor('subject-1');

    keys.goUnreachable();
    keys.comeBack();

    expect(await keys.findKeyFor('subject-1')).toEqual(key);
  });
});
