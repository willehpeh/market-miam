import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { MasterKeyVersionMissingError } from './master-key-version-missing.error';
import { WrappedKey } from './wrapped-key';

// The versioned ring of master keys that wrap per-subject data keys. Wrapping
// always uses the current version; unwrapping selects by the version stamped on
// the row (data_keys.key_version), so rotation is: add a key, flip current,
// deploy — old rows re-wrap lazily as they are read (see PostgresDataEncryptionKeyStore), and
// a version is retirable once no row references it. Validated once here so a
// misconfigured ring dies at boot, not mid-decrypt.
export class MasterKeyring {
  private readonly keys: Map<number, Buffer>;

  constructor(keys: ReadonlyMap<number, Buffer>, private readonly current: number) {
    if (keys.size === 0) {
      throw new Error('MasterKeyring: at least one master key is required');
    }
    for (const [version, key] of keys) {
      if (!Number.isInteger(version) || version < 1) {
        throw new Error(`MasterKeyring: key versions must be positive integers, got "${version}"`);
      }
      if (key.length !== 32) {
        throw new Error(`MasterKeyring: master key version ${version} must be 32 bytes (AES-256)`);
      }
    }
    if (!keys.has(current)) {
      throw new Error(`MasterKeyring: current version ${current} is not in the keyring`);
    }
    this.keys = new Map(keys);
  }

  // The pre-rotation shape: one key, version 1 by convention — matching the
  // key_version DEFAULT that stamps rows created before versioning existed.
  static single(key: Buffer): MasterKeyring {
    return new MasterKeyring(new Map([[1, key]]), 1);
  }

  private currentKey(): Buffer {
    return this.keyFor(this.current);
  }

  private keyFor(version: number): Buffer {
    const key = this.keys.get(version);
    if (!key) {
      throw new MasterKeyVersionMissingError(version);
    }
    return key;
  }

  wrap(dataKey: Buffer, owner: string): WrappedKey {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.currentKey(), iv);
    cipher.setAAD(Buffer.from(owner, 'utf8'));
    const ciphertext = Buffer.concat([cipher.update(dataKey), cipher.final()]);
    return new WrappedKey(Buffer.concat([iv, cipher.getAuthTag(), ciphertext]), this.current);
  }

  unwrap({ bytes, version }: WrappedKey, owner: string): Buffer {
    const decipher = createDecipheriv('aes-256-gcm', this.keyFor(version), bytes.subarray(0, 12));
    decipher.setAAD(Buffer.from(owner, 'utf8'));
    decipher.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
  }

  hasRotatedSince(wrapped: WrappedKey): boolean {
    return wrapped.version !== this.current;
  }
}
