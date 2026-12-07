import { randomBytes } from 'node:crypto';
import { DataEncryptionKeyStore } from '../../ports/data-encryption-key-store';
import { DataEncryptionKeyStoreUnreachableError } from './data-encryption-key-store-unreachable.error';

// A shredded subject keeps its entry as a null tombstone, so it can never be minted again.
export class InMemoryDataEncryptionKeyStore implements DataEncryptionKeyStore {
  private readonly keys = new Map<string, Buffer | null>();
  private readonly shredAfter = new Map<string, Date>();
  private reachable = true;

  getOrCreateKeyFor(subjectId: string): Promise<Buffer> {
    return this.whenReachable(() => {
      let key = this.keys.get(subjectId);
      if (key === null) {
        return Promise.reject(new Error(`InMemoryDataEncryptionKeyStore: the key for "${subjectId}" was shredded`));
      }
      if (!key) {
        key = randomBytes(32);
        this.keys.set(subjectId, key);
      }
      return Promise.resolve(key);
    });
  }

  findKeysFor(subjectIds: string[]): Promise<Map<string, Buffer>> {
    return this.whenReachable(() => {
      const found = new Map<string, Buffer>();
      for (const subjectId of subjectIds) {
        const key = this.keys.get(subjectId);
        if (key) {
          found.set(subjectId, key);
        }
      }
      return Promise.resolve(found);
    });
  }

  shred(subjectId: string): Promise<void> {
    return this.whenReachable(() => {
      if (this.keys.has(subjectId)) {
        this.keys.set(subjectId, null);
      }
      return Promise.resolve();
    });
  }

  scheduleShred(subjectId: string, at: Date): Promise<void> {
    return this.whenReachable(() => {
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
