export class BrevoUnreachableError extends Error {
  override readonly name = 'BrevoUnreachableError';

  constructor() {
    super('Brevo is unreachable');
  }
}
