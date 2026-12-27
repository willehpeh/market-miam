export class KeyRefusedByAuth0Error extends Error {
  override readonly name = 'KeyRefusedByAuth0Error';

  constructor(what: string, status: number, errorCode?: string) {
    super(`Auth0 refused platform key to ${what}: ${[status, errorCode].filter(Boolean).join(' ')}`);
  }
}
