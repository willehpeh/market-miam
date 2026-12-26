import { Url } from '@market-miam/common';
import { ThirdPartyApi } from '../../third-party/third-party-api';
import { Auth0Refusal } from './auth0-refusal';
import { Auth0UnreachableError } from './auth0-unreachable.error';
import { ManagementToken } from './management-token';

type Request = { method?: string; headers?: Record<string, string>; body?: string };

export class Auth0ManagementApi {
  private readonly auth0: ThirdPartyApi;
  private sharedToken?: Promise<ManagementToken>;

  constructor(
    private readonly issuer: string,
    private readonly clientId: string,
    private readonly clientSecret: string,
    private readonly now: () => number = Date.now,
    timeoutMs = 10_000,
  ) {
    this.auth0 = new ThirdPartyApi(new Url(issuer), () => new Auth0UnreachableError(), timeoutMs);
  }

  async fetch(path: string, request: Request = {}): Promise<Response> {
    const token = await this.currentToken();
    return this.auth0.call(path, {
      ...request,
      headers: { ...request.headers, authorization: token.authorization() },
    });
  }

  private async currentToken(): Promise<ManagementToken> {
    if (!this.sharedToken) {
      this.sharedToken = this.requestToken().catch((error: unknown) => {
        this.sharedToken = undefined;
        throw error;
      });
    }
    const token = await this.sharedToken;
    if (!token.isDueForRenewalAt(this.now())) {
      return token;
    }
    this.sharedToken = undefined;
    return this.currentToken();
  }

  private async requestToken(): Promise<ManagementToken> {
    const requestedAt = this.now();
    const response = await this.auth0.call('oauth/token', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'client_credentials',
        client_id: this.clientId,
        client_secret: this.clientSecret,
        audience: new URL('api/v2/', this.issuer).href,
      }),
    });
    if (!response.ok) {
      throw (await Auth0Refusal.readFrom(response)).asErrorTo('issue a token');
    }
    return ManagementToken.readFrom(response, requestedAt);
  }
}
