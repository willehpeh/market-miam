import { StoredEvent } from '../../domain/stored-event';
import { DecryptionKey } from './decryption-key';
import { Envelope } from './envelope';
import { FieldAddress } from './field-address';

export class EncryptedEvent {
  constructor(
    readonly event: StoredEvent,
    private readonly envelopes: ReadonlyMap<string, Envelope>,
  ) {}

  holdsCiphertext(): boolean {
    return this.envelopes.size > 0;
  }

  decryptedWith(key: DecryptionKey): StoredEvent {
    const payload = { ...this.event.payload };
    for (const [field, envelope] of this.envelopes) {
      payload[field] = this.decryptField(envelope, key, this.addressOf(field));
    }
    return { ...this.event, payload };
  }

  // Still strict on purpose — an authentication failure is the tamper signal,
  // not a degradable read (ADR 0039 covers missing keys, not bad ciphertexts). The
  // message names the second possible cause: the AAD binds the stream position
  // predicted at encrypt time, so a store that broke the append position
  // promise fails here identically to tampering.
  private decryptField(envelope: Envelope, key: DecryptionKey, address: FieldAddress): string {
    try {
      return envelope.decryptedWith(key, address);
    } catch (error) {
      throw new Error(
        `PersonalDataEncryption: authentication failed for ${address.described()} — the ciphertext was ` +
          'tampered with, or its AAD no longer matches the stored position',
        { cause: error },
      );
    }
  }

  private addressOf(field: string): FieldAddress {
    return new FieldAddress(this.event.streamId, this.event.type, field, this.event.streamPosition);
  }
}
