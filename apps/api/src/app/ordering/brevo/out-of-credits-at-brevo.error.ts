export class OutOfCreditsAtBrevoError extends Error {
  override readonly name = 'OutOfCreditsAtBrevoError';

  constructor() {
    super('Brevo has no credits left to send emails');
  }
}
