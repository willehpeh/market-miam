import { DataEncryptionKeyStore } from '../../ports/data-encryption-key-store';
import { DomainEvent } from '../../domain/domain-event';
import { EventMetadata } from '../../domain/event-metadata';
import { KeyName } from '../../domain/key-name';
import { StoredEvent } from '../../domain/stored-event';
import { DataEncryptionKeys } from './data-encryption-keys';
import { PersonalDataSubjectMissingError } from './personal-data-subject-missing.error';
import { DataKey } from '../../domain/data-key';
import { DecryptionKey } from '../../domain/decryption-key';
import { ShreddedKey } from '../../domain/shredded-key';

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
    return this.store.getOrCreateKeyFor(this.scoped(this.subjectOf(metadata), event.type));
  }

  async toDecrypt(events: StoredEvent[]): Promise<DecryptionKey[]> {
    const names = events.map((event) => this.nameOf(event));
    const found = await this.store.findKeysFor(names.filter((name) => name !== undefined));
    return names.map((name) => (name === undefined ? new ShreddedKey() : found.keyFor(name)));
  }

  private subjectOf(metadata?: Record<string, unknown>): string {
    const subjectId = this.subjectIn(metadata);
    if (subjectId === undefined) {
      throw new PersonalDataSubjectMissingError(this.subjectKey);
    }
    return subjectId;
  }

  // Total on purpose: a stored event without a resolvable subject has no
  // recoverable key, so its PII reads back as SHREDDED instead of throwing —
  // the log is append-only, so a throw here would brick the stream forever.
  // Write-path strictness is unchanged: toEncrypt still throws via subjectOf.
  private subjectIn(metadata?: Record<string, unknown>): string | undefined {
    const subject = new EventMetadata(metadata).text(this.subjectKey);
    return subject !== undefined && KeyName.accepts(subject) ? subject : undefined;
  }

  private nameOf(event: StoredEvent): KeyName | undefined {
    const subjectId = this.subjectIn(event.metadata);
    return subjectId === undefined ? undefined : this.scoped(subjectId, event.type);
  }

  private scoped(subjectId: string, eventType: string): KeyName {
    return new KeyName(subjectId, this.scopes[eventType]);
  }
}
