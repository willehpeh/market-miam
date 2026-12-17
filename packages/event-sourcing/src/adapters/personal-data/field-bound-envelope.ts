import type { DecryptionKey } from '../../domain/decryption-key';
import type { Envelope } from './envelope';
import type { FieldAddress } from './field-address';

const PREFIX = 'enc:v1:';

export class FieldBoundEnvelope implements Envelope {
  static in(value: string): FieldBoundEnvelope | undefined {
    return value.startsWith(PREFIX) ? new FieldBoundEnvelope(value.slice(PREFIX.length)) : undefined;
  }

  private constructor(private readonly ciphertext: string) {}

  decryptedWith(key: DecryptionKey, address: FieldAddress): string {
    return key.decrypt(this.ciphertext, address.fieldBinding());
  }
}
