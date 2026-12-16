import type { FieldAddress } from './field-address';

export class PersonalDataAuthenticationError extends Error {
  constructor(address: FieldAddress, cause: unknown) {
    super(
      `Authentication failed for ${address.described()}: the ciphertext was tampered with, or its AAD no longer ` +
        'matches the stored position',
      { cause },
    );
    this.name = 'PersonalDataAuthenticationError';
  }
}
