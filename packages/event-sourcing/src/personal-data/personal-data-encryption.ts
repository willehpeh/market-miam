import { DomainEvent } from '../event-store/domain-event';
import { StoredEvent } from '../event-store/stored-event';
import { DataEncryptionKeys } from './data-encryption-keys';
import { FieldAddress } from './field-address';
import { PersonalDataNotTextError } from './personal-data-not-text.error';
import { PersonalDataFields, PersonalDataRegistry } from './personal-data-registry';
import { PositionBoundEnvelope } from './position-bound-envelope';

export class PersonalDataEncryption {
  private readonly registry: PersonalDataRegistry;

  constructor(
    fields: PersonalDataFields,
    private readonly keys: DataEncryptionKeys,
  ) {
    this.registry = new PersonalDataRegistry(fields);
  }

  // Event i of the batch will land at expectedStreamPosition + i + 1; if the
  // concurrency check later rejects the append, nothing persists, so binding
  // the position into the AAD before the row exists cannot go stale.
  encrypted(
    streamId: string,
    events: DomainEvent[],
    expectedStreamPosition: number,
    metadata?: Record<string, unknown>,
  ): Promise<DomainEvent[]> {
    return Promise.all(
      events.map((event, index) => this.encrypt(event, streamId, expectedStreamPosition + index + 1, metadata)),
    );
  }

  async decrypted(events: StoredEvent[]): Promise<StoredEvent[]> {
    const encrypted = events.map((event) => this.registry.encryptedIn(event)).filter((event) => event.hasCiphertext());
    if (encrypted.length === 0) {
      return events;
    }
    const keys = await this.keys.toDecrypt(encrypted.map(({ event }) => event));
    const decrypted = new Map(encrypted.map((each, index) => [each.event, each.decryptedWith(keys[index])]));
    return events.map((event) => decrypted.get(event) ?? event);
  }

  private async encrypt(event: DomainEvent, streamId: string, streamPosition: number, metadata?: Record<string, unknown>): Promise<DomainEvent> {
    const fields = this.registry.presentIn(event);
    if (fields.length === 0) {
      return event;
    }
    const key = await this.keys.toEncrypt(event, metadata);
    const payload = { ...event.payload };
    for (const field of fields) {
      const value = payload[field];
      if (typeof value !== 'string') {
        throw new PersonalDataNotTextError(field, event.type);
      }
      payload[field] = PositionBoundEnvelope.encrypting(value, key, new FieldAddress(streamId, event.type, field, streamPosition));
    }
    return { ...event, payload };
  }
}
