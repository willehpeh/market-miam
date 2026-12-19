import type { DataKey } from '../../domain/data-key';
import type { DecryptionKey } from '../../domain/decryption-key';
import type { Envelope } from './envelope';
import type { FieldAddress } from './field-address';

const PREFIX = 'enc:v2:';

export class PositionBoundEnvelope implements Envelope {
  static in(value: string): PositionBoundEnvelope | undefined {
    return value.startsWith(PREFIX) ? new PositionBoundEnvelope(value.slice(PREFIX.length)) : undefined;
  }

  static encrypting(value: string, key: DataKey, address: FieldAddress): string {
    return `${PREFIX}${key.encrypt(value, address.positionBinding())}`;
  }

  private constructor(private readonly ciphertext: string) {}

  decryptedWith(key: DecryptionKey, address: FieldAddress): string {
    return key.decrypt(this.ciphertext, address.positionBinding());
  }
}
