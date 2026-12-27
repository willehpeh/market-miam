import { KeyRefusedByAuth0Error } from './key-refused-by-auth0.error';
import { RequestRefusedByAuth0Error } from './request-refused-by-auth0.error';

type Auth0Error = { errorCode?: string; message?: string };

const NOT_JSON = (): Auth0Error => ({});

export class Auth0Refusal {
  private constructor(
    private readonly status: number,
    private readonly error: Auth0Error,
  ) {}

  static async readFrom(response: Response): Promise<Auth0Refusal> {
    return new Auth0Refusal(response.status, (await response.json().catch(NOT_JSON)) as Auth0Error);
  }

  isOfTheAddress(): boolean {
    return this.status === 400 && this.error.errorCode === 'invalid_body' && / on property email\b/.test(this.error.message ?? '');
  }

  asErrorTo(what: string): Error {
    return this.isOfTheKey()
      ? new KeyRefusedByAuth0Error(what, this.status, this.error.errorCode)
      : new RequestRefusedByAuth0Error(what, this.status, this.error.errorCode);
  }

  private isOfTheKey(): boolean {
    return this.status === 401 || this.status === 403;
  }
}
