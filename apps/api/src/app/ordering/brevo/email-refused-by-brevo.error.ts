export class EmailRefusedByBrevoError extends Error {
  override readonly name = 'EmailRefusedByBrevoError';

  constructor(
    status: number,
    readonly code?: string,
  ) {
    super(`Brevo refused email: ${[status, code].filter(Boolean).join(' ')}`);
  }
}
