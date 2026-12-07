import { DataEncryptionKeyStore } from '../../ports/data-encryption-key-store';
import { DomainEvent } from '../../domain/domain-event';
import { StoredEvent } from '../../domain/stored-event';
import { DataEncryptionKeys } from './data-encryption-keys';
import { DataKey } from './data-key';
import { DecryptionKey } from './decryption-key';
import { KeysForOneRead } from './keys-for-one-read';
import { ShreddedKey } from './shredded-key';

// Event types whose PII is encrypted under a key of their own, `{subject}:{scope}`, so it can
// outlive the shredding of the subject's main key (ADR 0056).
export type KeyScopes = Record<string, string>;

export class SubjectKeys implements DataEncryptionKeys {
  constructor(
    private readonly store: DataEncryptionKeyStore,
    private readonly subjectKey: string,
    private readonly scopes: KeyScopes = {},
  ) {}

  async toEncrypt(event: DomainEvent, metadata?: Record<string, unknown>): Promise<DataKey> {
    return new DataKey(await this.store.getOrCreateKeyFor(this.scoped(this.subjectOf(metadata), event.type)));
  }

  toDecrypt(events: StoredEvent[]): Promise<DecryptionKey[]> {
    const keys = new KeysForOneRead(this.store);
    return Promise.all(events.map((event) => this.keyFor(event, keys)));
  }

  private subjectOf(metadata?: Record<string, unknown>): string {
    const subjectId = metadata?.[this.subjectKey];
    if (typeof subjectId !== 'string' || subjectId.length === 0) {
      throw new Error(`ShreddingEventStore: no ${this.subjectKey} in metadata for a PII-bearing event`);
    }
    return subjectId;
  }

  // Total on purpose: a stored event without a resolvable subject has no
  // recoverable key, so its PII reads back as SHREDDED instead of throwing —
  // the log is append-only, so a throw here would brick the stream forever.
  // Write-path strictness is unchanged: toEncrypt still throws via subjectOf.
  // Keyed by the scoped id, so a subject's `:legal` key stays apart from its main one.
  private keyFor(event: StoredEvent, keys: KeysForOneRead): Promise<DecryptionKey> {
    const subjectId = event.metadata?.[this.subjectKey];
    if (typeof subjectId !== 'string' || subjectId.length === 0) {
      return Promise.resolve(new ShreddedKey());
    }
    return keys.named(this.scoped(subjectId, event.type));
  }

  private scoped(subjectId: string, eventType: string): string {
    const scope = this.scopes[eventType];
    return scope ? `${subjectId}:${scope}` : subjectId;
  }
}
