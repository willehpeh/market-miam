export class KeyRefusedByAuth0Error extends Error {
  override readonly name = 'KeyRefusedByAuth0Error';

  constructor(status: number) {
    super(`Auth0 refused platform key: ${status}`);
  }
}
