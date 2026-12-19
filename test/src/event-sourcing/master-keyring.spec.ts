import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { MasterKeyring, MasterKeyVersionMissingError } from '@market-miam/event-sourcing';

describe('MasterKeyring', () => {
  it('single() wraps under version 1', () => {
    const key = randomBytes(32);
    const versionOne = new MasterKeyring(new Map([[1, key]]), 1);
    const dataKey = randomBytes(32);

    const wrapped = MasterKeyring.single(key).wrap(dataKey, 'owner');

    expect(versionOne.unwrap(wrapped, 'owner').equals(dataKey)).toBe(true);
    expect(versionOne.hasRotatedSince(wrapped)).toBe(false);
  });

  it('unwraps a key it wrapped', () => {
    const ring = MasterKeyring.single(randomBytes(32));
    const dataKey = randomBytes(32);

    expect(ring.unwrap(ring.wrap(dataKey, 'owner'), 'owner').equals(dataKey)).toBe(true);
  });

  it('wraps under its current version, not its highest', () => {
    const old = randomBytes(32);
    const ring = new MasterKeyring(new Map([[1, old], [2, randomBytes(32)]]), 1);
    const dataKey = randomBytes(32);

    const wrapped = ring.wrap(dataKey, 'owner');

    expect(MasterKeyring.single(old).unwrap(wrapped, 'owner').equals(dataKey)).toBe(true);
  });

  it('has rotated since a key wrapped under an earlier version, and not since its own', () => {
    const old = randomBytes(32);
    const rotated = new MasterKeyring(new Map([[1, old], [2, randomBytes(32)]]), 2);

    expect(rotated.hasRotatedSince(MasterKeyring.single(old).wrap(randomBytes(32), 'owner'))).toBe(true);
    expect(rotated.hasRotatedSince(rotated.wrap(randomBytes(32), 'owner'))).toBe(false);
  });

  it('refuses to unwrap a key wrapped under a version missing from the ring', () => {
    const retired = randomBytes(32);
    const current = randomBytes(32);
    const wrapped = new MasterKeyring(new Map([[1, retired], [2, current]]), 1).wrap(randomBytes(32), 'owner');

    expect(() => new MasterKeyring(new Map([[2, current]]), 2).unwrap(wrapped, 'owner')).toThrow(
      MasterKeyVersionMissingError,
    );
  });

  it('rejects an empty ring', () => {
    expect(() => new MasterKeyring(new Map(), 1)).toThrow(/at least one/);
  });

  it('rejects a current version that is not in the ring', () => {
    expect(() => new MasterKeyring(new Map([[1, randomBytes(32)]]), 2)).toThrow(
      /current version 2/,
    );
  });

  it('rejects a key that is not 32 bytes, naming its version', () => {
    expect(
      () => new MasterKeyring(new Map([[1, randomBytes(32)], [2, randomBytes(16)]]), 1),
    ).toThrow(/version 2.*32 bytes/);
  });

  it('rejects non-positive-integer versions', () => {
    expect(() => new MasterKeyring(new Map([[0, randomBytes(32)]]), 0)).toThrow(
      /positive integers/,
    );
    expect(() => new MasterKeyring(new Map([[1.5, randomBytes(32)]]), 1.5)).toThrow(
      /positive integers/,
    );
  });
});
