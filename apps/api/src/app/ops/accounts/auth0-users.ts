import { InvalidEmailError } from '@market-miam/common';
import { Auth0ManagementApi } from './auth0-management-api';
import { Auth0Refusal } from './auth0-refusal';

export interface Auth0User {
  email?: string;
  app_metadata?: { vendorId?: string };
}

export interface NewAuth0User {
  connection: string;
  email: string;
  app_metadata: { vendorId: string };
}

type IdentifiedAuth0User = Auth0User & { user_id: string };

export type UserCreation = 'created' | 'already-exists' | 'address-refused';

export class Auth0Users {
  constructor(private readonly api: Auth0ManagementApi) {}

  async create(user: NewAuth0User): Promise<UserCreation> {
    const response = await this.api.fetch('api/v2/users', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(user),
    });
    if (response.ok) {
      return 'created';
    }
    if (response.status === 409) {
      return 'already-exists';
    }
    const refusal = await Auth0Refusal.readFrom(response);
    if (refusal.isOfTheAddress()) {
      return 'address-refused';
    }
    throw refusal.asErrorTo('create a user');
  }

  async withEmail(email: string): Promise<Auth0User[]> {
    const response = await this.api.fetch(`api/v2/users-by-email?${new URLSearchParams({ email })}`);
    const onlyTheAddressCanBeWrong = response.status === 400;
    if (onlyTheAddressCanBeWrong) {
      throw new InvalidEmailError();
    }
    return this.usersIn(response, 'say who has an address');
  }

  async withVendorId(vendorId: string): Promise<{ user_id: string }[]> {
    const query = new URLSearchParams({
      q: `app_metadata.vendorId:"${vendorId}"`,
      search_engine: 'v3',
      fields: 'user_id,app_metadata',
      include_fields: 'true',
    });
    const nearMatches = await this.usersIn<IdentifiedAuth0User>(await this.api.fetch(`api/v2/users?${query}`), "find a vendor's users");
    return nearMatches.filter((user) => user.app_metadata?.vendorId === vendorId);
  }

  async delete(userId: string): Promise<void> {
    await this.throwIfRefused(await this.api.fetch(`api/v2/users/${encodeURIComponent(userId)}`, { method: 'DELETE' }), 'delete a user');
  }

  async page(page: number, perPage: number): Promise<Auth0User[]> {
    const query = new URLSearchParams({
      per_page: String(perPage),
      page: String(page),
      fields: 'email,app_metadata',
      include_fields: 'true',
    });
    return this.usersIn(await this.api.fetch(`api/v2/users?${query}`), 'list users');
  }

  private async usersIn<User extends Auth0User>(response: Response, what: string): Promise<User[]> {
    await this.throwIfRefused(response, what);
    return (await response.json()) as User[];
  }

  private async throwIfRefused(response: Response, what: string): Promise<void> {
    if (!response.ok) {
      throw (await Auth0Refusal.readFrom(response)).asErrorTo(what);
    }
  }
}
