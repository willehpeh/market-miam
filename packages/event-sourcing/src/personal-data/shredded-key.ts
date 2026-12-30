import type { DecryptionKey } from './decryption-key';

// A shredded field reads back as this sentinel string, not null — so read-model
// columns stay NOT NULL and value objects never see null.
export const SHREDDED = '<shredded>';

export class ShreddedKey implements DecryptionKey {
  decrypt(): string {
    return SHREDDED;
  }
}
