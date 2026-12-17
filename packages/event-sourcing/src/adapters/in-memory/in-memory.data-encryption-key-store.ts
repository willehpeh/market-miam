import { randomBytes } from 'node:crypto';
import { DataKey } from '../../domain/data-key';
import { FoundKeys } from '../../domain/found-keys';
import { KeyName } from '../../domain/key-name';
import { KeyShreddedError } from '../../domain/key-shredded.error';
import { DataEncryptionKeyStore } from '../../ports/data-encryption-key-store';
import { DataEncryptionKeyStoreUnreachableError } from './data-encryption-key-store-unreachable.error';

// A shredded subject keeps its entry as a null tombstone, so it can never be minted again.
export class InMemoryDataEncryptionKeyStore implements DataEncryptionKeyStore {
  private readonly keys = new Map<string, Buffer | null>();
  private readonly shredAfter = new Map<string, Date>();
  private reachable = true;

  getOrCreateKeyFor(name: KeyName): Promise<DataKey> {
    return this.whenReachable(() => {
      const subjectId = name.value();
      let key = this.keys.get(subjectId);
      if (key === null) {
        return Promise.reject(new KeyShreddedError(name));
      }
      if (!key) {
        key = randomBytes(32);
        this.keys.set(subjectId, key);
      }
      return Promise.resolve(new DataKey(key));
    });
  }

  findKeysFor(names: KeyName[]): Promise<FoundKeys> {
    return this.whenReachable(() => {
      const found = new Map<string, Buffer>();
      for (const subjectId of names.map((name) => name.value())) {
        const key = this.keys.get(subjectId);
        if (key) {
          found.set(subjectId, key);
        }
      }
      return Promise.resolve(new FoundKeys(found));
    });
  }

  shred(name: KeyName): Promise<void> {
    return this.whenReachable(() => {
      const subjectId = name.value();
      if (this.keys.has(subjectId)) {
        this.keys.set(subjectId, null);
      }
      return Promise.resolve();
    });
  }

  scheduleShred(name: KeyName, at: Date): Promise<void> {
    return this.whenReachable(() => {
      const subjectId = name.value();
      if (this.keys.get(subjectId)) {
        this.shredAfter.set(subjectId, at);
      }
      return Promise.resolve();
    });
  }

  shredDue(now: Date): Promise<void> {
    return this.whenReachable(() => {
      for (const [subjectId, at] of this.shredAfter) {
        if (at <= now) {
          this.keys.set(subjectId, null);
          this.shredAfter.delete(subjectId);
        }
      }
      return Promise.resolve();
    });
  }

  goUnreachable(): void {
    this.reachable = false;
  }

  comeBack(): void {
    this.reachable = true;
  }

  private whenReachable<T>(call: () => Promise<T>): Promise<T> {
    return this.reachable ? call() : Promise.reject(new DataEncryptionKeyStoreUnreachableError());
  }
}
