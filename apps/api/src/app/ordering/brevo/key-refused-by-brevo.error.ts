export class KeyRefusedByBrevoError extends Error {
  override readonly name = 'KeyRefusedByBrevoError';

  constructor(status: number) {
    super(`Brevo refused platform key: ${status}`);
  }
}
