import { randomBytes } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';
import { MasterKeyring } from '@market-miam/event-sourcing';
import { masterKeyring } from './master-keyring';

const configWith = (values: Record<string, string>): ConfigService =>
  ({ get: (name: string) => values[name] }) as unknown as ConfigService;

const key = () => randomBytes(32).toString('base64');
const ringOf = (version: number, base64: string) =>
  new MasterKeyring(new Map([[version, Buffer.from(base64, 'base64')]]), version);

describe('masterKeyring', () => {
  it('builds a version-1 ring from a lone MASTER_KEY', () => {
    const masterKey = key();
    const dataKey = randomBytes(32);

    const wrapped = masterKeyring(configWith({ MASTER_KEY: masterKey })).wrap(dataKey, 'owner');

    expect(ringOf(1, masterKey).unwrap(wrapped, 'owner').equals(dataKey)).toBe(true);
    expect(ringOf(1, masterKey).hasRotatedSince(wrapped)).toBe(false);
  });

  it('rejects a MASTER_KEY that is not 32 bytes', () => {
    const short = randomBytes(16).toString('base64');
    expect(() => masterKeyring(configWith({ MASTER_KEY: short }))).toThrow(/32 bytes/);
  });

  it('throws when neither MASTER_KEYS nor MASTER_KEY is set', () => {
    expect(() => masterKeyring(configWith({}))).toThrow(/MASTER_KEY/);
  });

  it('parses a MASTER_KEYS ring and MASTER_KEY_CURRENT', () => {
    const [first, second] = [key(), key()];
    const dataKey = randomBytes(32);
    const ring = masterKeyring(configWith({ MASTER_KEYS: `1:${first};2:${second}`, MASTER_KEY_CURRENT: '2' }));

    const underTheFirst = ringOf(1, first).wrap(dataKey, 'owner');

    expect(ring.unwrap(underTheFirst, 'owner').equals(dataKey)).toBe(true);
    expect(ring.hasRotatedSince(underTheFirst)).toBe(true);
    expect(ringOf(2, second).unwrap(ring.wrap(dataKey, 'owner'), 'owner').equals(dataKey)).toBe(true);
  });

  it('requires MASTER_KEY_CURRENT when MASTER_KEYS is set', () => {
    expect(() => masterKeyring(configWith({ MASTER_KEYS: `1:${key()}` }))).toThrow(
      /MASTER_KEY_CURRENT/,
    );
  });

  it('rejects a MASTER_KEYS entry without a version prefix', () => {
    expect(() =>
      masterKeyring(configWith({ MASTER_KEYS: key(), MASTER_KEY_CURRENT: '1' })),
    ).toThrow(/<version>:<base64>/);
  });

  it('rejects a ring entry that is not 32 bytes, naming its version', () => {
    const short = randomBytes(16).toString('base64');
    expect(() =>
      masterKeyring(configWith({ MASTER_KEYS: `1:${key()};2:${short}`, MASTER_KEY_CURRENT: '1' })),
    ).toThrow(/version 2.*32 bytes/);
  });

  it('rejects a MASTER_KEY_CURRENT that names no ring entry', () => {
    expect(() =>
      masterKeyring(configWith({ MASTER_KEYS: `1:${key()}`, MASTER_KEY_CURRENT: '3' })),
    ).toThrow(/current version 3/);
  });
});
