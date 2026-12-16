export class PersonalDataNotTextError extends Error {
  constructor(field: string, eventType: string) {
    super(`The personal data field "${field}" of "${eventType}" must be text to encrypt`);
    this.name = 'PersonalDataNotTextError';
  }
}
