import { DataKey } from '../domain/data-key';
import { FoundKeys } from '../domain/found-keys';
import { KeyName } from '../domain/key-name';

export abstract class DataEncryptionKeyStore {
  abstract getOrCreateKeyFor(name: KeyName): Promise<DataKey>;
  abstract findKeysFor(names: KeyName[]): Promise<FoundKeys>;
  abstract shred(name: KeyName): Promise<void>;
  // A key that must outlive its subject's erasure, then die (ADR 0056): shredDue shreds it
  // once `at` has come.
  abstract scheduleShred(name: KeyName, at: Date): Promise<void>;
  abstract shredDue(now: Date): Promise<void>;
}
