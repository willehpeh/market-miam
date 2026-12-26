export class Auth0UnreachableError extends Error {
  override readonly name = 'Auth0UnreachableError';

  constructor() {
    super('Auth0 is unreachable');
  }
}
