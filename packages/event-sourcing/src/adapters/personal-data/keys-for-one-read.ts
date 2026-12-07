import { DataEncryptionKeyStore } from '../../ports/data-encryption-key-store';
import { DataKey } from './data-key';
import { DecryptionKey } from './decryption-key';
import { ShreddedKey } from './shredded-key';

// One lookup per key for a whole read. Every lookup is a data_keys query in production,
// and a 10,000-event PII stream used to pay one per event (M6, baseline 2026-10-29). Made
// per read and dropped with it, so a key shredded between two reads is gone from the next.
// It keeps the pending lookup, so the read's events share it instead of each starting their own.
export class KeysForOneRead {
  private readonly lookups = new Map<string, Promise<DecryptionKey>>();

  constructor(private readonly store: DataEncryptionKeyStore) {}

  named(name: string): Promise<DecryptionKey> {
    let key = this.lookups.get(name);
    if (!key) {
      key = this.store.findKeyFor(name).then((material) => (material === null ? new ShreddedKey() : new DataKey(material)));
      this.lookups.set(name, key);
    }
    return key;
  }
}
