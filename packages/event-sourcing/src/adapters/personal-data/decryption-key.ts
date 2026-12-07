import { DataKey } from './data-key';
import { ShreddedKey } from './shredded-key';

export interface DecryptionKey {
  decrypt(ciphertext: string, additional: Buffer): string;
}

export function decryptionKeyFrom(material: Buffer | undefined): DecryptionKey {
  return material === undefined ? new ShreddedKey() : new DataKey(material);
}
