import { createServer, IncomingMessage, Server, ServerResponse } from 'node:http';
import { AddressInfo } from 'node:net';

export interface FakeStripeAccount {
  id: string;
  metadata: Record<string, string>;
  onboarded?: boolean;
  informationDueBy?: string;
}

async function bodyOf(req: IncomingMessage): Promise<string> {
  let body = '';
  for await (const chunk of req) body += chunk;
  return body;
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

export class FakeStripe {
  readonly accounts: FakeStripeAccount[] = [];
  private server!: Server;
  private readonly usedTokens = new Set<string>();
  private readonly replies = new Map<string, { status: number; body: unknown }>();
  private lastToken = 0;
  private expressOnlyInThePreview = false;
  private everyCallAnswered?: number;
  private delayMs = 0;
  private tokensExpired = false;
  private versionRequired = false;

  async start(): Promise<string> {
    this.server = createServer((req, res) => void this.handle(req, res));
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}/`;
  }

  stop(): Promise<void> {
    return new Promise((resolve) => this.server.close(() => resolve()));
  }

  newAccountToken(): string {
    return `accttok_test_${++this.lastToken}`;
  }

  refuseExpressOutsideThePreview(): void {
    this.expressOnlyInThePreview = true;
  }

  completeOnboarding(accountId: string): void {
    const account = this.accounts.find((held) => held.id === accountId);
    if (account) {
      account.onboarded = true;
    }
  }

  askForInformationBy(accountId: string, time: string): void {
    const account = this.accounts.find((held) => held.id === accountId);
    if (account) {
      account.informationDueBy = time;
    }
  }

  answerEveryCallWith(status: number): void {
    this.everyCallAnswered = status;
  }

  refuseCallsNamingNoVersion(): void {
    this.versionRequired = true;
  }

  expireTokens(): void {
    this.tokensExpired = true;
  }

  answerAfter(ms: number): void {
    this.delayMs = ms;
  }

  accountsMadeFor(registrationId: string): string[] {
    return this.accounts.filter((account) => account.metadata['registrationId'] === registrationId).map((account) => account.id);
  }

  private asReturned(account: FakeStripeAccount, include: string[]): object {
    const cardPayments = account.onboarded
      ? { status: 'active', status_details: [] }
      : { status: 'restricted', status_details: [{ code: 'requirements_past_due', resolution: 'provide_info' }] };
    return {
      id: account.id,
      metadata: account.metadata,
      object: 'v2.core.account',
      configuration: include.includes('configuration.merchant') ? { merchant: { capabilities: { card_payments: cardPayments } } } : null,
      requirements: include.includes('requirements')
        ? { summary: { minimum_deadline: this.deadlineOf(account) } }
        : null,
    };
  }

  private deadlineOf(account: FakeStripeAccount): object | null {
    if (account.informationDueBy) {
      return { status: 'currently_due', time: account.informationDueBy };
    }
    return account.onboarded ? null : { status: 'past_due', time: null };
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, this.delayMs));
    const url = new URL(req.url ?? '/', 'http://fake');
    if (this.versionRequired && !req.headers['stripe-version']) {
      return send(res, 400, { error: { message: 'You did not provide an API version. You need to provide an API version header.' } });
    }
    if (this.everyCallAnswered) {
      return send(res, this.everyCallAnswered, { error: { type: 'api_error', message: 'Stripe could not answer.' } });
    }
    if (req.method === 'POST' && url.pathname === '/v2/core/account_tokens') {
      return send(res, 200, { id: this.newAccountToken(), object: 'v2.core.account_token', used: false });
    }
    if (req.method === 'POST' && url.pathname === '/v2/core/accounts') {
      const key = req.headers['idempotency-key'];
      if (this.tokensExpired) {
        return send(res, 400, { error: { code: 'token_expired', message: 'The account token has expired.' } });
      }
      const replied = typeof key === 'string' ? this.replies.get(key) : undefined;
      if (replied) {
        return send(res, replied.status, replied.body);
      }
      if (this.expressOnlyInThePreview && req.headers['stripe-version'] !== '2026-10-28.preview') {
        return send(res, 400, { error: { code: 'account_controller_unsupported_configuration', message: 'The Express Dashboard with Stripe collecting fees and covering losses is in preview.' } });
      }
      const { account_token, metadata } = JSON.parse(await bodyOf(req)) as { account_token: string; metadata: Record<string, string> };
      if (this.usedTokens.has(account_token)) {
        return send(res, 400, { error: { code: 'token_already_used', message: `The token ${account_token} has already been used. Each account token can only be used once.` } });
      }
      this.usedTokens.add(account_token);
      const account = { id: `acct_fake_${this.accounts.length + 1}`, metadata };
      this.accounts.push(account);
      const reply = { status: 200, body: { ...account, object: 'v2.core.account' } };
      if (typeof key === 'string') {
        this.replies.set(key, reply);
      }
      return send(res, reply.status, reply.body);
    }
    if (req.method === 'GET' && url.pathname === '/v2/core/accounts') {
      const limit = Number(url.searchParams.get('limit') ?? 10);
      const page = Number(url.searchParams.get('page') ?? 0);
      const newestFirst = [...this.accounts].reverse();
      const data = newestFirst.slice(page * limit, (page + 1) * limit).map((account) => this.asReturned(account, []));
      const more = (page + 1) * limit < newestFirst.length;
      return send(res, 200, { data, next_page_url: more ? `/v2/core/accounts?limit=${limit}&page=${page + 1}` : null, previous_page_url: null });
    }
    const accountId = /^\/v2\/core\/accounts\/([^/]+)$/.exec(url.pathname)?.[1];
    if (req.method === 'GET' && accountId) {
      const account = this.accounts.find((held) => held.id === accountId);
      if (!account) {
        return send(res, 403, { error: { code: 'forbidden', message: `The provided key does not have permission to access account ${accountId}.` } });
      }
      return send(res, 200, this.asReturned(account, url.searchParams.getAll('include')));
    }
    send(res, 404, { error: { code: 'not_found', message: `No such route: ${req.method} ${url.pathname}` } });
  }
}
