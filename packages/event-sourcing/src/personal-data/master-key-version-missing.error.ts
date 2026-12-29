export class MasterKeyVersionMissingError extends Error {
  constructor(version: number) {
    super(`No master key for key_version ${version}: was it retired before every key was re-wrapped?`);
    this.name = 'MasterKeyVersionMissingError';
  }
}
