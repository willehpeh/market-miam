import type { DecryptionKey } from '../../domain/decryption-key';
import type { FieldAddress } from './field-address';
import { FieldBoundEnvelope } from './field-bound-envelope';
import { PositionBoundEnvelope } from './position-bound-envelope';

export interface Envelope {
  decryptedWith(key: DecryptionKey, address: FieldAddress): string;
}

export const Envelope = {
  in(value: unknown): Envelope | undefined {
    return typeof value === 'string' ? PositionBoundEnvelope.in(value) ?? FieldBoundEnvelope.in(value) : undefined;
  },
};
