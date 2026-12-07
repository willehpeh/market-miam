export class DataEncryptionKeyStoreUnreachableError extends Error {
  constructor() {
    super('The data keys are unreachable');
    this.name = 'DataEncryptionKeyStoreUnreachableError';
  }
}
