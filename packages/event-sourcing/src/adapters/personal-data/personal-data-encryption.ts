import { DomainEvent } from '../../domain/domain-event';
import { StoredEvent } from '../../domain/stored-event';
import { DataEncryptionKeys } from './data-encryption-keys';
import { DecryptionKey } from './decryption-key';

export type PersonalDataFields = Record<string, string[]>;

// The envelope version names the AAD that encrypted the value: v1 bound
// stream/type/field, v2 adds the stream position. Encrypt always writes the
// current version; decrypt dispatches on the prefix — the log is append-only,
// so v1 values never rewrite and their AAD is kept verbatim forever.
const V1_PREFIX = 'enc:v1:';
const V2_PREFIX = 'enc:v2:';

export class PersonalDataEncryption {
  constructor(
    private readonly fields: PersonalDataFields,
    private readonly keys: DataEncryptionKeys,
  ) {}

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
    const encrypted = events.filter((event) => this.encryptedFieldsOf(event).length > 0);
    if (encrypted.length === 0) {
      return events;
    }
    const keys = await this.keys.toDecrypt(encrypted);
    const keyOf = new Map(encrypted.map((event, index) => [event, keys[index]]));
    return events.map((event) => {
      const key = keyOf.get(event);
      return key ? this.decrypt(event, key) : event;
    });
  }

  private async encrypt(event: DomainEvent, streamId: string, streamPosition: number, metadata?: Record<string, unknown>): Promise<DomainEvent> {
    // null and undefined mean "nothing to encrypt" and pass through untouched;
    // any other non-string PII value still fails loudly below.
    const fields = (this.fields[event.type] ?? []).filter((field) => event.payload[field] != null);
    if (fields.length === 0) {
      return event;
    }
    const key = await this.keys.toEncrypt(event, metadata);
    const payload = { ...event.payload };
    for (const field of fields) {
      const value = payload[field];
      if (typeof value !== 'string') {
        throw new Error(`ShreddingEventStore: PII field "${field}" of "${event.type}" must be a string to encrypt`);
      }
      payload[field] = `${V2_PREFIX}${key.encrypt(value, aadV2(streamId, event.type, field, streamPosition))}`;
    }
    return { ...event, payload };
  }

  private decrypt(event: StoredEvent, key: DecryptionKey): StoredEvent {
    const payload = { ...event.payload };
    for (const field of this.encryptedFieldsOf(event)) {
      payload[field] = this.decryptField(payload[field] as string, key, event, field);
    }
    return { ...event, payload };
  }

  private encryptedFieldsOf(event: StoredEvent): string[] {
    return (this.fields[event.type] ?? []).filter((field) => {
      const value = event.payload[field];
      return typeof value === 'string' && isEnvelope(value);
    });
  }

  // Still strict on purpose — an authentication failure is the tamper signal,
  // not a degradable read (ADR 0039 covers missing keys, not bad ciphertexts). The
  // message names the second possible cause: the AAD binds the stream position
  // predicted at encrypt time, so a store that broke the append position
  // promise fails here identically to tampering.
  private decryptField(envelope: string, key: DecryptionKey, event: StoredEvent, field: string): string {
    try {
      return key.decrypt(envelope.slice(V2_PREFIX.length), aadFor(envelope, event, field));
    } catch (error) {
      throw new Error(
        `ShreddingEventStore: authentication failed for "${field}" of "${event.type}" at ` +
          `${event.streamId}#${event.streamPosition} — the ciphertext was tampered with, or its ` +
          'AAD no longer matches the stored position',
        { cause: error },
      );
    }
  }
}

function isEnvelope(value: string): boolean {
  return value.startsWith(V1_PREFIX) || value.startsWith(V2_PREFIX);
}

function aadFor(envelope: string, event: StoredEvent, field: string): Buffer {
  return envelope.startsWith(V1_PREFIX)
    ? aadV1(event.streamId, event.type, field)
    : aadV2(event.streamId, event.type, field, event.streamPosition);
}

// v1 bound whose field a ciphertext is (stream, type, field, NUL-separated) but
// not which occurrence: two same-type events in one stream had interchangeable
// ciphertexts. Kept verbatim to decrypt values encrypted before v2.
function aadV1(streamId: string, eventType: string, field: string): Buffer {
  return Buffer.from(`${streamId}\u0000${eventType}\u0000${field}`, 'utf8');
}

// v2 adds the stream position — a ciphertext moved to any other event fails
// authentication — and length-prefixes each component, so no separator
// ambiguity exists regardless of component content.
function aadV2(streamId: string, eventType: string, field: string, streamPosition: number): Buffer {
  return lengthPrefixed(streamId, eventType, field, String(streamPosition));
}

function lengthPrefixed(...components: string[]): Buffer {
  return Buffer.concat(
    components.flatMap((component) => {
      const bytes = Buffer.from(component, 'utf8');
      const length = Buffer.alloc(4);
      length.writeUInt32BE(bytes.length);
      return [length, bytes];
    }),
  );
}
