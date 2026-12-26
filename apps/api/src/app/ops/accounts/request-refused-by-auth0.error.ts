export class RequestRefusedByAuth0Error extends Error {
  override readonly name = 'RequestRefusedByAuth0Error';

  constructor(what: string, status: number, errorCode?: string) {
    super(`Auth0 refused to ${what}: ${[status, errorCode].filter(Boolean).join(' ')}`);
  }
}
