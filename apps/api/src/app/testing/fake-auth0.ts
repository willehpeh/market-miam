import { createServer, IncomingMessage, Server, ServerResponse } from 'node:http';
import { AddressInfo } from 'node:net';

type Refusal = { status: number; errorCode?: string };

export interface Auth0User {
  connection?: string;
  email?: string;
  app_metadata?: { vendorId?: string };
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

function refuse(res: ServerResponse, { status, errorCode }: Refusal, message?: string): void {
  send(res, status, { statusCode: status, errorCode, message });
}

async function bodyOf(req: IncomingMessage): Promise<string> {
  let body = '';
  for await (const chunk of req) body += chunk;
  return body;
}

export class FakeAuth0 {
  readonly tokenRequests: Record<string, string>[] = [];
  readonly userPages: URLSearchParams[] = [];
  users: Auth0User[] = [];
  private tokenRefusal?: Refusal;
  private listRefusal?: Refusal;
  private creationRefusal?: Refusal;
  private lookupRefusal?: Refusal;
  private findsAddressesMalformed = false;
  private tokenLifetimeInSeconds = 86_400;
  private silent = false;
  private everyCallAnswered?: number;
  private server!: Server;
  private readonly ids = new WeakMap<Auth0User, string>();
  private lastId = 0;

  async start(): Promise<string> {
    this.server = createServer((req, res) => void this.handle(req, res));
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}/`;
  }

  stop(): Promise<void> {
    return new Promise((resolve) => {
      this.server.close(() => resolve());
      this.server.closeAllConnections();
    });
  }

  refuseTokens(status: number): void {
    this.tokenRefusal = { status };
  }

  grantTokens(): void {
    this.tokenRefusal = undefined;
  }

  expireTokensAfter(seconds: number): void {
    this.tokenLifetimeInSeconds = seconds;
  }

  refuseLists(status: number, errorCode?: string): void {
    this.listRefusal = { status, errorCode };
  }

  refuseCreations(status: number, errorCode?: string): void {
    this.creationRefusal = { status, errorCode };
  }

  refuseLookups(status: number, errorCode?: string): void {
    this.lookupRefusal = { status, errorCode };
  }

  findAddressesMalformed(): void {
    this.findsAddressesMalformed = true;
  }

  answerEveryCallWith(status: number): void {
    this.everyCallAnswered = status;
  }

  goSilent(): void {
    this.silent = true;
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (this.silent) {
      return;
    }
    if (this.everyCallAnswered) {
      return send(res, this.everyCallAnswered, { statusCode: this.everyCallAnswered });
    }
    const url = new URL(req.url ?? '/', 'http://fake');
    if (req.method === 'POST' && url.pathname === '/oauth/token') {
      this.tokenRequests.push(JSON.parse(await bodyOf(req)));
      return this.tokenRefusal
        ? send(res, this.tokenRefusal.status, { error: 'access_denied' })
        : send(res, 200, { access_token: this.latestToken(), expires_in: this.tokenLifetimeInSeconds, token_type: 'Bearer' });
    }
    if (req.method === 'GET' && url.pathname === '/api/v2/users' && url.searchParams.has('q')) {
      if (this.refusesToken(req, res)) {
        return;
      }
      const vendorId = /^app_metadata\.vendorId:"(.*)"$/.exec(url.searchParams.get('q') ?? '')?.[1];
      return send(res, 200, this.nearMatchesOf(vendorId).map((user) => ({ user_id: this.idOf(user), app_metadata: user.app_metadata })));
    }
    if (req.method === 'DELETE' && url.pathname.startsWith('/api/v2/users/')) {
      if (this.refusesToken(req, res)) {
        return;
      }
      const id = decodeURIComponent(url.pathname.slice('/api/v2/users/'.length));
      this.users = this.users.filter((user) => this.idOf(user) !== id);
      res.writeHead(204).end();
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/v2/users') {
      if (this.refusesToken(req, res)) {
        return;
      }
      this.userPages.push(url.searchParams);
      if (this.listRefusal) {
        return refuse(res, this.listRefusal);
      }
      const page = Number(url.searchParams.get('page'));
      const perPage = Number(url.searchParams.get('per_page'));
      return send(res, 200, this.users.slice(page * perPage, (page + 1) * perPage));
    }
    if (req.method === 'POST' && url.pathname === '/api/v2/users') {
      if (this.refusesToken(req, res)) {
        return;
      }
      const user = JSON.parse(await bodyOf(req)) as Auth0User;
      if (this.creationRefusal) {
        return refuse(res, this.creationRefusal, `The user ${user.email} could not be created.`);
      }
      if (this.findsAddressesMalformed) {
        return send(res, 400, {
          statusCode: 400,
          error: 'Bad Request',
          message: `Payload validation error: 'Object didn't pass validation for format email: ${user.email}' on property email (The user's email).`,
          errorCode: 'invalid_body',
        });
      }
      if (this.users.some((each) => each.email === user.email && each.connection === user.connection)) {
        return send(res, 409, { statusCode: 409, error: 'Conflict', message: 'The user already exists.' });
      }
      this.users.push(user);
      return send(res, 201, user);
    }
    if (req.method === 'GET' && url.pathname === '/api/v2/users-by-email') {
      if (this.refusesToken(req, res)) {
        return;
      }
      if (this.findsAddressesMalformed) {
        return send(res, 400, { statusCode: 400, error: 'Bad Request' });
      }
      if (this.lookupRefusal) {
        return refuse(res, this.lookupRefusal);
      }
      const email = url.searchParams.get('email');
      return send(res, 200, this.users.filter((user) => user.email === email).map(withoutItsConnection));
    }
    send(res, 404, {});
  }

  private nearMatchesOf(vendorId?: string): Auth0User[] {
    return this.users.filter((user) => !!vendorId && !!user.app_metadata?.vendorId?.includes(vendorId));
  }

  private refusesToken(req: IncomingMessage, res: ServerResponse): boolean {
    if (req.headers.authorization === `Bearer ${this.latestToken()}`) {
      return false;
    }
    send(res, 401, { error: 'invalid_token' });
    return true;
  }

  private idOf(user: Auth0User): string {
    const id = this.ids.get(user) ?? `email|${++this.lastId}`;
    this.ids.set(user, id);
    return id;
  }

  private latestToken(): string {
    return `token-${this.tokenRequests.length}`;
  }
}

function withoutItsConnection({ email, app_metadata }: Auth0User) {
  return { email, ...(app_metadata && { app_metadata }) };
}
