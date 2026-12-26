import { InvalidEmailError } from '@market-miam/common';
import { Auth0ManagementApi } from './auth0-management-api';
import { KeyRefusedByAuth0Error } from './key-refused-by-auth0.error';

// A user as the Management API returns it, as far as Market Miam reads one.
export interface Auth0User {
  email?: string;
  app_metadata?: { vendorId?: string };
}

export interface NewAuth0User {
  connection: string;
  email: string;
  app_metadata: { vendorId: string };
}

// What asking Auth0 to create a user came to, short of a failure.
export type UserCreation = 'created' | 'already-exists' | 'address-refused';

// Auth0 refusing a request for a reason Market Miam cannot act on. Thrown, so its caller fails
// loudly and a processor's subscription retries. It carries the status and Auth0's error code,
// never Auth0's message, which can name the address.
export class Auth0Refusal extends Error {
  constructor(what: string, readonly status: number, errorCode?: string) {
    super(`Auth0 refused to ${what}: ${[status, errorCode].filter(Boolean).join(' ')}`);
  }
}

const BAD_REQUEST = 400;
const CONFLICT = 409;

interface ErrorBody {
  errorCode?: string;
  message?: string;
}

// The tenant's users, through its Management API: the HTTP is all here, so the adapters
// only translate what these methods answer into their ports' terms.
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
    if (response.status === CONFLICT) {
      return 'already-exists';
    }
    const error = await errorBodyOf(response);
    if (response.status === BAD_REQUEST && refusesTheAddress(error)) {
      return 'address-refused';
    }
    throw refusalTo('create a user', response, error);
  }

  async withEmail(email: string): Promise<Auth0User[]> {
    const response = await this.api.fetch(`api/v2/users-by-email?${new URLSearchParams({ email })}`);
    // The address is the lookup's one parameter, so Auth0 refusing the lookup refuses the address,
    // checking addresses more strictly than Email does.
    if (response.status === BAD_REQUEST) {
      throw new InvalidEmailError();
    }
    return answerOf(response, 'say who has an address');
  }

  // Users whose app_metadata holds exactly this vendorId. Auth0's user search is full-text and
  // may answer near matches too, which are no one's to touch here.
  async withVendorId(vendorId: string): Promise<{ user_id: string }[]> {
    const query = new URLSearchParams({
      q: `app_metadata.vendorId:"${vendorId}"`,
      search_engine: 'v3',
      fields: 'user_id,app_metadata',
      include_fields: 'true',
    });
    const response = await this.api.fetch(`api/v2/users?${query}`);
    const found = await answerOf<(Auth0User & { user_id: string })[]>(response, "find a vendor's users");
    return found.filter((user) => user.app_metadata?.vendorId === vendorId);
  }

  async delete(userId: string): Promise<void> {
    const response = await this.api.fetch(`api/v2/users/${encodeURIComponent(userId)}`, { method: 'DELETE' });
    if (!response.ok) {
      throw refusalTo('delete a user', response, await errorBodyOf(response));
    }
  }

  async page(page: number, perPage: number): Promise<Auth0User[]> {
    const query = new URLSearchParams({
      per_page: String(perPage),
      page: String(page),
      fields: 'email,app_metadata',
      include_fields: 'true',
    });
    return answerOf(await this.api.fetch(`api/v2/users?${query}`), 'list users');
  }
}

async function answerOf<T>(response: Response, what: string): Promise<T> {
  if (!response.ok) {
    throw refusalTo(what, response, await errorBodyOf(response));
  }
  return (await response.json()) as T;
}

function refusalTo(what: string, { status }: Response, { errorCode }: ErrorBody): Error {
  return status === 401 || status === 403 ? new KeyRefusedByAuth0Error(what, status, errorCode) : new Auth0Refusal(what, status, errorCode);
}

// Auth0 answers errors in JSON, but whatever stands in front of it may not.
async function errorBodyOf(response: Response): Promise<ErrorBody> {
  return response.json().catch(() => ({}));
}

// Auth0's payload validation failing on the email property, and only that: any other 400 may
// be a fault of ours, better thrown and retried than taken for a refused address.
function refusesTheAddress({ errorCode, message }: ErrorBody): boolean {
  return errorCode === 'invalid_body' && / on property email\b/.test(message ?? '');
}
