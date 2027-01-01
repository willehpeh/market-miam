import { createServer, IncomingMessage, Server, ServerResponse } from 'node:http';
import { AddressInfo } from 'node:net';
import { StripeDelivery } from './stripe-delivery';

export const FAKE_STRIPE_KEY = 'sk_test_fake';

const KNOWN_EVENT_TYPES = [
  'v1.checkout.session.completed',
  'v1.payment_intent.succeeded',
  'v1.payment_intent.canceled',
  'v1.refund.created',
  'v1.refund.updated',
  'v1.refund.failed',
  'v1.charge.refunded',
  'v1.charge.refund.updated',
  'v1.charge.dispute.created',
  'v1.charge.dispute.updated',
  'v1.charge.dispute.funds_withdrawn',
  'v1.charge.dispute.funds_reinstated',
  'v1.charge.dispute.closed',
];

const DISPUTE_CARD = 'tok_createDispute';

const CLOSED_DISPUTE_STATUSES = ['won', 'lost', 'warning_closed'];

export interface FakeStripeAccount {
  id: string;
  metadata: Record<string, string>;
  onboarded?: boolean;
  closed?: boolean;
  informationDueBy?: string;
  businessUrl?: string;
  productDescription?: string;
  mcc?: string;
}

async function bodyOf(req: IncomingMessage): Promise<string> {
  let body = '';
  for await (const chunk of req) body += chunk;
  return body;
}

type FakePageLine = { description: string; quantity: number; unitAmount: number; metadata: Record<string, string> };

interface FakePage {
  id: string;
  account: string;
  url: string;
  successUrl: string;
  cancelUrl: string | null;
  expiresAt: number;
  metadata: Record<string, string>;
  paymentMetadata: Record<string, string>;
  lines: FakePageLine[];
  paymentIntent: string | null;
  paymentStatus: 'requires_capture' | 'succeeded' | 'canceled';
  customer: FakePaymentMethod | null;
}

type FakePaymentMethod = { email: string; name: string; token: string };

type FakeNotice = { id: string; type: string; context?: string; object: { id: string; type: string; url: string } };

interface FakeRefund {
  id: string;
  account: string;
  paymentIntent: string;
  amount: number;
  status: string;
}

interface FakeDispute {
  id: string;
  account: string;
  paymentIntent: string;
  amount: number;
  status: string;
}

class ReceivedForm {
  constructor(private readonly form: URLSearchParams) {}

  field(name: string): string | null {
    return this.form.get(name);
  }

  metadataUnder(field: string): Record<string, string> {
    const metadata: Record<string, string> = {};
    for (const [key, value] of this.form) {
      if (key.startsWith(`${field}[`)) {
        metadata[key.slice(field.length + 1, -1)] = value;
      }
    }
    return metadata;
  }

  lineItems(): FakePageLine[] {
    const lines: FakePageLine[] = [];
    for (let index = 0; this.form.has(`line_items[${index}][quantity]`); index++) {
      const item = `line_items[${index}]`;
      lines.push({
        description: this.field(`${item}[price_data][product_data][name]`) ?? '',
        quantity: Number(this.field(`${item}[quantity]`)),
        unitAmount: Number(this.field(`${item}[price_data][unit_amount]`)),
        metadata: this.metadataUnder(`${item}[metadata]`),
      });
    }
    return lines;
  }
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

function refuseAsNoAccountId(res: ServerResponse, id: string): void {
  const message = `Provided account id ${id} must be valid.`;
  send(res, 400, {
    error: {
      code: 'invalid_fields',
      message: `Some fields in the request were invalid: 'id: ${message}'`,
      invalid_fields: [{ field: 'id', message }],
    },
  });
}

function refuseAccess(res: ServerResponse, accountId: string): void {
  send(res, 403, { error: { code: 'forbidden', message: `The provided key does not have permission to access account ${accountId}.` } });
}

type AccountCreation = {
  account_token: string;
  metadata: Record<string, string>;
  defaults?: { profile?: { business_url?: string; product_description?: string } };
  configuration?: { merchant?: { mcc?: string } };
};

type AccountLinkRequest = {
  account: string;
  use_case: { type: 'account_onboarding'; account_onboarding: { return_url: string; refresh_url?: string } };
};

const EXPRESS_PREVIEW = '2026-10-28.preview';
const EXPRESS_RELEASE = '2026-11-18.endive';

export class FakeStripe {
  readonly accounts: FakeStripeAccount[] = [];
  private readonly pages = new Map<string, FakePage>();
  private readonly paymentMethods = new Map<string, FakePaymentMethod>();
  private readonly refunds = new Map<string, FakeRefund>();
  private readonly disputes = new Map<string, FakeDispute>();
  private readonly eventDestinations = new Map<string, string[]>();
  private baseUrl = '';
  private accountLinks = 0;
  private loginLinks = 0;
  private server!: Server;
  private readonly usedTokens = new Set<string>();
  private readonly declinedCaptures = new Map<string, string>();
  private readonly replies = new Map<string, { status: number; body: unknown }>();
  private failingTheNextCall = false;
  private lastToken = 0;
  private everyCallAnswered?: number;
  private keyLacksPermission = false;
  private delayMs = 0;
  private tokensExpired = false;
  private previewEnded = false;
  private readonly expiredTokens = new Set<string>();
  private readonly accountsWithoutAccess = new Set<string>();
  private delivery?: StripeDelivery;
  private readonly notices: FakeNotice[] = [];

  async start(): Promise<string> {
    this.server = createServer((req, res) => void this.handle(req, res));
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
    this.baseUrl = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}/`;
    return this.baseUrl;
  }

  stop(): Promise<void> {
    return new Promise((resolve) => this.server.close(() => resolve()));
  }

  notifies(delivery: StripeDelivery): void {
    this.delivery = delivery;
  }

  async accountOpenedFor(vendorId: string, withinMs = 30_000): Promise<string> {
    const deadline = Date.now() + withinMs;
    let opened = this.accounts.find((each) => each.metadata['vendorId'] === vendorId);
    while (!opened && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      opened = this.accounts.find((each) => each.metadata['vendorId'] === vendorId);
    }
    if (!opened) {
      throw new Error(`FakeStripe opened no account for ${vendorId}`);
    }
    return opened.id;
  }

  newAccountToken(): string {
    return `accttok_test_${++this.lastToken}`;
  }

  completeOnboarding(accountId: string): void {
    const account = this.accounts.find((each) => each.id === accountId);
    if (account) {
      account.onboarded = true;
      this.raiseOnPlatform('v2.core.account[configuration.merchant].capability_status_updated', this.accountObject(accountId));
    }
  }

  closeAccount(accountId: string): void {
    const account = this.accounts.find((each) => each.id === accountId);
    if (account) {
      account.closed = true;
      this.raiseOnPlatform('v2.core.account.closed', this.accountObject(accountId));
    }
  }

  restrictCardPayments(accountId: string): void {
    const account = this.accounts.find((each) => each.id === accountId);
    if (account) {
      account.onboarded = false;
      this.raiseOnPlatform('v2.core.account[configuration.merchant].capability_status_updated', this.accountObject(accountId));
    }
  }

  askForInformationBy(accountId: string, time: string): void {
    const account = this.accounts.find((each) => each.id === accountId);
    if (account) {
      account.informationDueBy = time;
      this.raiseOnPlatform('v2.core.account[requirements].updated', this.accountObject(accountId));
    }
  }

  answerEveryCallWith(status: number): void {
    this.everyCallAnswered = status;
  }

  loseAccessTo(accountId: string): void {
    this.accountsWithoutAccess.add(accountId);
  }

  regainAccessTo(accountId: string): void {
    this.accountsWithoutAccess.delete(accountId);
  }

  takePermissionFromKey(): void {
    this.keyLacksPermission = true;
  }

  goUnreachable(): void {
    this.everyCallAnswered = 503;
  }

  comeBack(): void {
    this.everyCallAnswered = undefined;
  }

  endThePreview(): void {
    this.previewEnded = true;
  }

  expireTokens(): void {
    this.tokensExpired = true;
  }

  expireToken(token: string): void {
    this.expiredTokens.add(token);
  }

  failTheNextCall(): void {
    this.failingTheNextCall = true;
  }

  declineCapturesOf(paymentId: string, code = 'card_declined'): void {
    this.declinedCaptures.set(paymentId, code);
  }

  expireHold(paymentId: string): void {
    const page = this.pageWithPayment(paymentId);
    if (page) {
      page.paymentStatus = 'canceled';
      this.raiseOnAccount('v1.payment_intent.canceled', page.account, this.paymentObject(paymentId));
    }
  }

  moveRefundTo(refundId: string, status: string): void {
    const refund = this.refunds.get(refundId);
    if (refund) {
      refund.status = status;
      this.raiseOnAccount(status === 'failed' ? 'v1.refund.failed' : 'v1.refund.updated', refund.account, this.refundObject(refundId));
    }
  }

  openDisputeOn(paymentId: string): void {
    const page = this.pageWithPayment(paymentId);
    if (page) {
      const dispute = this.disputeOn(page, paymentId);
      this.raiseOnAccount('v1.charge.dispute.funds_withdrawn', dispute.account, this.disputeObject(dispute.id));
    }
  }

  moveDisputeTo(disputeId: string, status: string): void {
    const dispute = this.disputes.get(disputeId);
    if (dispute) {
      dispute.status = status;
      if (CLOSED_DISPUTE_STATUSES.includes(status)) {
        this.raiseOnAccount('v1.charge.dispute.closed', dispute.account, this.disputeObject(disputeId));
      }
    }
  }

  refundsOn(accountId: string): string[] {
    return [...this.refunds.values()].filter((refund) => refund.account === accountId).map((refund) => refund.paymentIntent);
  }

  releasedHoldsOn(accountId: string): string[] {
    return [...this.pages.values()].filter((page) => page.account === accountId && page.paymentStatus === 'canceled').map((page) => page.paymentIntent ?? '');
  }

  capturedPayments(): string[] {
    return [...this.pages.values()].flatMap(({ paymentIntent, paymentStatus }) => (paymentIntent && paymentStatus === 'succeeded' ? [paymentIntent] : []));
  }

  refundOf(paymentId: string): string {
    return this.idFor(paymentId, this.refunds, 'refund');
  }

  disputeOf(paymentId: string): string {
    return this.idFor(paymentId, this.disputes, 'dispute');
  }

  addEventDestination(destinationId: string, enabledEvents: string[] = []): void {
    this.eventDestinations.set(destinationId, enabledEvents);
  }

  answerAfter(ms: number): void {
    this.delayMs = ms;
  }

  businessUrlOf(accountId: string): string | undefined {
    return this.accounts.find((account) => account.id === accountId)?.businessUrl;
  }

  businessOf(accountId: string): { productDescription?: string; mcc?: string } {
    const account = this.accounts.find((each) => each.id === accountId);
    return { productDescription: account?.productDescription, mcc: account?.mcc };
  }

  accountsMadeFor(registrationId: string): string[] {
    return this.accounts.filter((account) => account.metadata['registrationId'] === registrationId).map((account) => account.id);
  }

  private idFor(paymentId: string, from: Map<string, { id: string; paymentIntent: string }>, kind: string): string {
    const found = [...from.values()].find((each) => each.paymentIntent === paymentId);
    if (!found) {
      throw new Error(`FakeStripe has no ${kind} of ${paymentId}`);
    }
    return found.id;
  }

  private asReturned(account: FakeStripeAccount, include: string[]): object {
    if (account.closed) {
      return { id: account.id, object: 'v2.core.account', closed: true, metadata: null, configuration: null, requirements: null };
    }
    const cardPayments = account.onboarded
      ? { status: 'active', status_details: [] }
      : { status: 'restricted', status_details: [{ code: 'requirements_past_due', resolution: 'provide_info' }] };
    return {
      id: account.id,
      metadata: account.metadata,
      object: 'v2.core.account',
      closed: false,
      configuration: include.includes('configuration.merchant') ? { merchant: { capabilities: { card_payments: cardPayments } } } : null,
      requirements: include.includes('requirements') ? this.requirementsOf(account) : null,
    };
  }

  private requirementsOf(account: FakeStripeAccount): object {
    if (account.informationDueBy) {
      return {
        entries: [this.awaitingTheUser('currently_due')],
        alternatives: [],
        summary: { minimum_deadline: { status: 'currently_due', time: account.informationDueBy } },
      };
    }
    if (account.onboarded) {
      return { entries: [], alternatives: [], summary: null };
    }
    return { entries: [this.awaitingTheUser('past_due')], alternatives: [], summary: { minimum_deadline: { status: 'past_due', time: null } } };
  }

  private awaitingTheUser(status: string): object {
    return { awaiting_action_from: 'user', description: 'identity.business_details.phone', errors: [], minimum_deadline: { status }, reference: null };
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, this.delayMs));
    const url = new URL(req.url ?? '/', 'http://fake');
    if (!req.headers['stripe-version']) {
      return send(res, 400, { error: { message: 'You did not provide an API version. You need to provide an API version header.' } });
    }
    if (this.everyCallAnswered) {
      return send(res, this.everyCallAnswered, { error: { type: 'api_error', message: 'Stripe could not answer.' } });
    }
    if (this.keyLacksPermission) {
      return send(res, 403, { error: { code: 'forbidden', message: 'Permission denied. The API key does not have the correct permissions for this call.' } });
    }
    const connected = String(req.headers['stripe-context'] ?? req.headers['stripe-account']);
    if (this.accountsWithoutAccess.has(connected)) {
      return send(res, 403, {
        error: {
          type: 'api_error',
          code: 'account_invalid',
          message: `The provided key does not have access to account '${connected}' (or that account does not exist). Application access may have been revoked.`,
        },
      });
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
      const version = String(req.headers['stripe-version']);
      if (this.previewEnded && version === EXPRESS_PREVIEW) {
        return send(res, 400, { error: { message: `Invalid Stripe API version: ${version}.` } });
      }
      if (version !== EXPRESS_PREVIEW && version !== EXPRESS_RELEASE) {
        return send(res, 400, { error: { code: 'account_controller_unsupported_configuration', message: 'The Express Dashboard with Stripe collecting fees and covering losses is released from 2026-11-18.endive.' } });
      }
      const { account_token, metadata, defaults, configuration } = JSON.parse(await bodyOf(req)) as AccountCreation;
      if (this.expiredTokens.has(account_token)) {
        return send(res, 400, { error: { code: 'token_expired', message: 'The account token has expired.' } });
      }
      if (this.usedTokens.has(account_token)) {
        return send(res, 400, { error: { code: 'token_already_used', message: `The token ${account_token} has already been used. Each account token can only be used once.` } });
      }
      this.usedTokens.add(account_token);
      const account = { id: `acct_fake_${this.accounts.length + 1}`, metadata };
      this.accounts.push({ ...account, businessUrl: defaults?.profile?.business_url, productDescription: defaults?.profile?.product_description, mcc: configuration?.merchant?.mcc });
      const reply = { status: 200, body: { ...account, object: 'v2.core.account' } };
      if (typeof key === 'string') {
        this.replies.set(key, reply);
      }
      send(res, reply.status, reply.body);
      this.raiseOnPlatform('v2.core.account.created', this.accountObject(account.id));
      return;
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
      if (!accountId.startsWith('acct_')) {
        return refuseAsNoAccountId(res, accountId);
      }
      const account = this.accounts.find((each) => each.id === accountId);
      if (!account) {
        return refuseAccess(res, accountId);
      }
      return send(res, 200, this.asReturned(account, url.searchParams.getAll('include')));
    }
    if (req.method === 'POST' && url.pathname === '/v2/core/account_links') {
      return this.createAccountLink(JSON.parse(await bodyOf(req)) as AccountLinkRequest, res);
    }
    const loginLink = req.method === 'POST' ? url.pathname.match(/^\/v1\/accounts\/([^/]+)\/login_links$/) : null;
    if (loginLink) {
      return this.createLoginLink(loginLink[1], res);
    }
    if (req.method === 'POST' && url.pathname === '/v1/checkout/sessions') {
      return this.createPage(new ReceivedForm(new URLSearchParams(await bodyOf(req))), req.headers['stripe-account'], res);
    }
    if (req.method === 'POST' && url.pathname === '/v1/payment_methods') {
      const form = new URLSearchParams(await bodyOf(req));
      const id = `pm_fake_${this.paymentMethods.size + 1}`;
      this.paymentMethods.set(id, { email: form.get('billing_details[email]') ?? '', name: form.get('billing_details[name]') ?? '', token: form.get('card[token]') ?? '' });
      return send(res, 200, { id, object: 'payment_method' });
    }
    const confirmed = /^\/v1\/payment_pages\/([^/]+)\/confirm$/.exec(url.pathname)?.[1];
    if (req.method === 'POST' && confirmed) {
      return this.confirmPage(confirmed, new URLSearchParams(await bodyOf(req)), req.headers['stripe-account'], res);
    }
    const pageId = /^\/v1\/checkout\/sessions\/([^/]+)$/.exec(url.pathname)?.[1];
    if (req.method === 'GET' && pageId) {
      const page = this.pages.get(pageId);
      const context = req.headers['stripe-context'] ?? req.headers['stripe-account'];
      if (!page || page.account !== context) {
        return send(res, 404, { error: { code: 'resource_missing', message: `No such checkout.session: '${pageId}'` } });
      }
      return send(res, 200, this.pageAsReturned(page, url.searchParams.getAll('expand[]')));
    }
    const paymentId = /^\/v1\/payment_intents\/([^/]+)$/.exec(url.pathname)?.[1];
    if (req.method === 'GET' && paymentId) {
      const context = req.headers['stripe-context'] ?? req.headers['stripe-account'];
      const page = this.pageWithPayment(paymentId, context);
      if (!page) {
        return send(res, 404, { error: { code: 'resource_missing', message: `No such payment_intent: '${paymentId}'` } });
      }
      return send(res, 200, this.paymentAsReturned(page));
    }
    const captured = /^\/v1\/payment_intents\/([^/]+)\/capture$/.exec(url.pathname)?.[1];
    if (req.method === 'POST' && captured) {
      return this.capture(captured, req.headers['stripe-account'], req.headers['idempotency-key'], res);
    }
    const cancelled = /^\/v1\/payment_intents\/([^/]+)\/cancel$/.exec(url.pathname)?.[1];
    if (req.method === 'POST' && cancelled) {
      return this.cancel(cancelled, req.headers['stripe-account'], req.headers['idempotency-key'], res);
    }
    if (req.method === 'POST' && url.pathname === '/v1/refunds') {
      return this.refund(new URLSearchParams(await bodyOf(req)), req.headers['idempotency-key'], req.headers['stripe-account'], res);
    }
    const refundId = /^\/v1\/refunds\/([^/]+)$/.exec(url.pathname)?.[1];
    if (req.method === 'GET' && refundId) {
      return this.readRefund(refundId, req.headers['stripe-context'] ?? req.headers['stripe-account'], res);
    }
    const disputeId = /^\/v1\/disputes\/([^/]+)$/.exec(url.pathname)?.[1];
    if (req.method === 'GET' && disputeId) {
      return this.readDispute(disputeId, req.headers['stripe-context'] ?? req.headers['stripe-account'], res);
    }
    if (req.method === 'GET' && url.pathname === '/v2/core/events') {
      return this.listNotices(url.searchParams.get('object_id'), req.headers['stripe-context'], res);
    }
    const destinationId = /^\/v2\/core\/event_destinations\/([^/]+)$/.exec(url.pathname)?.[1];
    if (destinationId) {
      return this.eventDestination(destinationId, req.method === 'POST' ? (JSON.parse(await bodyOf(req)) as { enabled_events?: string[] }) : {}, res);
    }
    send(res, 404, { error: { code: 'not_found', message: `No such route: ${req.method} ${url.pathname}` } });
  }

  private eventDestination(destinationId: string, { enabled_events }: { enabled_events?: string[] }, res: ServerResponse): void {
    if (!this.eventDestinations.has(destinationId)) {
      return send(res, 404, { error: { code: 'not_found', message: `No such event_destination: '${destinationId}'` } });
    }
    const unknown = (enabled_events ?? []).filter((type) => !KNOWN_EVENT_TYPES.includes(type));
    if (unknown.length > 0) {
      return send(res, 400, { error: { message: `You passed invalid Event type(s) in the \`enabled_events\` parameter: \`${unknown.join('`, `')}\`.`, event_type: unknown } });
    }
    if (enabled_events) {
      this.eventDestinations.set(destinationId, enabled_events);
    }
    send(res, 200, { id: destinationId, object: 'v2.core.event_destination', enabled_events: this.eventDestinations.get(destinationId), event_payload: 'thin' });
  }

  private createAccountLink({ account, use_case }: AccountLinkRequest, res: ServerResponse): void {
    if (!this.accounts.some((each) => each.id === account)) {
      return refuseAccess(res, account);
    }
    if (!use_case.account_onboarding.refresh_url) {
      return send(res, 400, { error: { code: 'invalid_fields', message: 'use_case.account_onboarding.refresh_url: Required request field missing' } });
    }
    this.accountLinks += 1;
    send(res, 200, { object: 'v2.core.account_link', account, url: `${this.baseUrl}setup/e/${account}/${this.accountLinks}`, use_case });
  }

  private createLoginLink(accountId: string, res: ServerResponse): void {
    const account = this.accounts.find((each) => each.id === accountId);
    if (!account) {
      return refuseAccess(res, accountId);
    }
    if (!account.onboarded) {
      return send(res, 400, { error: { type: 'invalid_request_error', message: 'Cannot create a login link for an account that has not completed onboarding.' } });
    }
    this.loginLinks += 1;
    send(res, 200, { object: 'login_link', created: 1797109021, url: `${this.baseUrl}express/${accountId}/${this.loginLinks}` });
  }

  private createPage(form: ReceivedForm, account: string | string[] | undefined, res: ServerResponse): void {
    if (!form.field('success_url')) {
      return send(res, 400, { error: { code: 'parameter_missing', param: 'success_url', message: 'Missing required param: success_url.' } });
    }
    const id = `cs_test_fake_${this.pages.size + 1}`;
    const page: FakePage = {
      id,
      account: typeof account === 'string' ? account : 'platform',
      url: `${this.baseUrl}g/pay/${id}`,
      successUrl: form.field('success_url') ?? '',
      cancelUrl: form.field('cancel_url'),
      expiresAt: Number(form.field('expires_at')),
      metadata: form.metadataUnder('metadata'),
      paymentMetadata: form.metadataUnder('payment_intent_data[metadata]'),
      lines: form.lineItems(),
      paymentIntent: null,
      paymentStatus: 'requires_capture',
      customer: null,
    };
    this.pages.set(id, page);
    send(res, 200, this.pageAsReturned(page, []));
  }

  private confirmPage(pageId: string, form: URLSearchParams, account: string | string[] | undefined, res: ServerResponse): void {
    const page = this.pages.get(pageId);
    if (!page || page.account !== account) {
      return send(res, 404, { error: { code: 'resource_missing', message: `No such payment_page: '${pageId}'` } });
    }
    const paymentMethod = this.paymentMethods.get(form.get('payment_method') ?? '');
    if (!paymentMethod?.name) {
      return send(res, 400, { error: { code: 'checkout_confirm_error', extra_fields: { confirm_error_reason: 'billing_details_name_blank' } } });
    }
    page.paymentIntent = `pi_fake_${pageId}`;
    page.customer = paymentMethod;
    send(res, 200, { id: pageId, object: 'payment_page', status: 'complete' });
    this.raiseOnAccount('v1.checkout.session.completed', page.account, { id: pageId, type: 'checkout.session', url: `/v1/checkout/sessions/${pageId}` });
  }

  private capture(paymentId: string, account: string | string[] | undefined, key: string | string[] | undefined, res: ServerResponse): void {
    if (this.replays(key, res) || this.failsThisCall(key, res)) {
      return;
    }
    const page = this.pageWithPayment(paymentId, account);
    if (!page) {
      return send(res, 404, { error: { code: 'resource_missing', message: `No such payment_intent: '${paymentId}'` } });
    }
    if (page.paymentStatus !== 'requires_capture') {
      return this.refuseToReplay(key, res, {
        error: {
          type: 'invalid_request_error',
          code: 'payment_intent_unexpected_state',
          message: `This PaymentIntent could not be captured because it has a status of ${page.paymentStatus}. Only a PaymentIntent with one of the following statuses may be captured: requires_capture.`,
          payment_intent: this.paymentAsReturned(page),
        },
      });
    }
    const declined = this.declinedCaptures.get(paymentId);
    if (declined) {
      return this.refuseToReplay(key, res, {
        error: { type: 'card_error', code: declined, message: 'Your card was declined.', payment_intent: this.paymentAsReturned(page) },
      }, 402);
    }
    page.paymentStatus = 'succeeded';
    this.sendToReplay(key, res, this.paymentAsReturned(page));
    this.raiseOnAccount('v1.payment_intent.succeeded', page.account, this.paymentObject(paymentId));
    if (page.customer?.token === DISPUTE_CARD) {
      this.disputeOn(page, paymentId);
    }
  }

  private disputeOn(page: FakePage, paymentId: string): FakeDispute {
    const dispute = { id: `du_fake_${this.disputes.size + 1}`, account: page.account, paymentIntent: paymentId, amount: this.totalOf(page), status: 'needs_response' };
    this.disputes.set(dispute.id, dispute);
    return dispute;
  }

  private refund(form: URLSearchParams, key: string | string[] | undefined, account: string | string[] | undefined, res: ServerResponse): void {
    const paymentId = form.get('payment_intent') ?? '';
    if (this.replays(key, res) || this.failsThisCall(key, res)) {
      return;
    }
    const page = this.pageWithPayment(paymentId, account);
    if (!page) {
      return send(res, 404, { error: { code: 'resource_missing', param: 'payment_intent', message: `No such payment_intent: '${paymentId}'` } });
    }
    if (page.paymentStatus !== 'succeeded') {
      return this.refuseToReplay(key, res, {
        error: {
          type: 'invalid_request_error',
          message: `This uncaptured Charge was created by a PaymentIntent (${paymentId}). You must cancel the PaymentIntent to reverse the authorization instead of refunding the Charge directly.`,
        },
      });
    }
    if ([...this.disputes.values()].some((dispute) => dispute.paymentIntent === paymentId)) {
      return this.refuseToReplay(key, res, { error: { type: 'invalid_request_error', code: 'charge_disputed', message: `Charge ch_fake_${page.id} has been charged back; cannot issue a refund.` } });
    }
    const unrefunded = this.totalOf(page) - this.refundedOf(paymentId);
    if (unrefunded <= 0) {
      return this.refuseToReplay(key, res, { error: { type: 'invalid_request_error', code: 'charge_already_refunded', message: `Charge ch_fake_${page.id} has already been refunded.` } });
    }
    const refund = { id: `re_fake_${this.refunds.size + 1}`, account: page.account, paymentIntent: paymentId, amount: Number(form.get('amount') ?? unrefunded), status: 'succeeded' };
    this.refunds.set(refund.id, refund);
    this.sendToReplay(key, res, this.refundAsReturned(refund));
    this.raiseOnAccount('v1.refund.created', refund.account, this.refundObject(refund.id));
  }

  private readRefund(refundId: string, account: string | string[] | undefined, res: ServerResponse): void {
    const refund = this.refunds.get(refundId);
    if (!refund || refund.account !== account) {
      return send(res, 404, { error: { code: 'resource_missing', param: 'refund', message: `No such refund: '${refundId}'` } });
    }
    send(res, 200, this.refundAsReturned(refund));
  }

  private readDispute(disputeId: string, account: string | string[] | undefined, res: ServerResponse): void {
    const dispute = this.disputes.get(disputeId);
    if (!dispute || dispute.account !== account) {
      return send(res, 404, { error: { code: 'resource_missing', param: 'dispute', message: `No such dispute: '${disputeId}'` } });
    }
    send(res, 200, { id: dispute.id, object: 'dispute', amount: dispute.amount, currency: 'eur', payment_intent: dispute.paymentIntent, status: dispute.status });
  }

  private refundAsReturned(refund: FakeRefund): object {
    return { id: refund.id, object: 'refund', amount: refund.amount, currency: 'eur', payment_intent: refund.paymentIntent, status: refund.status };
  }

  private cancel(paymentId: string, account: string | string[] | undefined, key: string | string[] | undefined, res: ServerResponse): void {
    if (this.replays(key, res) || this.failsThisCall(key, res)) {
      return;
    }
    const page = this.pageWithPayment(paymentId, account);
    if (!page) {
      return send(res, 404, { error: { code: 'resource_missing', message: `No such payment_intent: '${paymentId}'` } });
    }
    if (page.paymentStatus !== 'requires_capture') {
      return this.refuseToReplay(key, res, {
        error: {
          type: 'invalid_request_error',
          code: 'payment_intent_unexpected_state',
          message: `You cannot cancel this PaymentIntent because it has a status of ${page.paymentStatus}. Only a PaymentIntent with one of the following statuses may be canceled: requires_payment_method, requires_capture, requires_reauthorization, requires_confirmation, requires_action, expired, processing.`,
          payment_intent: this.paymentAsReturned(page),
        },
      });
    }
    page.paymentStatus = 'canceled';
    this.sendToReplay(key, res, this.paymentAsReturned(page));
    this.raiseOnAccount('v1.payment_intent.canceled', page.account, this.paymentObject(paymentId));
  }

  private replays(key: string | string[] | undefined, res: ServerResponse): boolean {
    const replied = typeof key === 'string' ? this.replies.get(key) : undefined;
    if (replied) {
      send(res, replied.status, replied.body);
    }
    return replied !== undefined;
  }

  private failsThisCall(key: string | string[] | undefined, res: ServerResponse): boolean {
    if (!this.failingTheNextCall) {
      return false;
    }
    this.failingTheNextCall = false;
    const body = { error: { type: 'api_error', message: 'An unknown error occurred.' } };
    if (typeof key === 'string') {
      this.replies.set(key, { status: 500, body });
    }
    send(res, 500, body);
    return true;
  }

  private refuseToReplay(key: string | string[] | undefined, res: ServerResponse, body: unknown, status = 400): void {
    if (typeof key === 'string') {
      this.replies.set(key, { status, body });
    }
    send(res, status, body);
  }

  private sendToReplay(key: string | string[] | undefined, res: ServerResponse, body: unknown): void {
    if (typeof key === 'string') {
      this.replies.set(key, { status: 200, body });
    }
    send(res, 200, body);
  }

  private raiseOnPlatform(type: string, object: FakeNotice['object']): void {
    this.notices.push({ id: `evt_fake_${this.notices.length + 1}`, type, object });
    void this.delivery?.platformNotice(type, object);
  }

  private raiseOnAccount(type: string, account: string, object: FakeNotice['object']): void {
    this.notices.push({ id: `evt_fake_${this.notices.length + 1}`, type, context: account, object });
    void this.delivery?.accountNotice(type, account, object);
  }

  private listNotices(objectId: string | null, context: string | string[] | undefined, res: ServerResponse): void {
    const about = this.notices.filter((notice) => notice.object.id === objectId && notice.context === context).reverse();
    send(res, 200, {
      data: about.map(({ id, type, object }) => ({ id, object: 'v2.core.event', type, context, livemode: false, related_object: object })),
      next_page_url: null,
      previous_page_url: null,
    });
  }

  private accountObject(accountId: string): FakeNotice['object'] {
    return { id: accountId, type: 'v2.core.account', url: `/v2/core/accounts/${accountId}` };
  }

  private paymentObject(paymentId: string): FakeNotice['object'] {
    return { id: paymentId, type: 'payment_intent', url: `/v1/payment_intents/${paymentId}` };
  }

  private disputeObject(disputeId: string): FakeNotice['object'] {
    return { id: disputeId, type: 'dispute', url: `/v1/disputes/${disputeId}` };
  }

  private refundedOf(paymentId: string): number {
    return [...this.refunds.values()].filter((refund) => refund.paymentIntent === paymentId && refund.status !== 'failed').reduce((sum, refund) => sum + refund.amount, 0);
  }

  private refundObject(refundId: string): FakeNotice['object'] {
    return { id: refundId, type: 'refund', url: `/v1/refunds/${refundId}` };
  }

  private pageWithPayment(paymentId: string, account?: string | string[]): FakePage | undefined {
    return [...this.pages.values()].find((each) => each.paymentIntent === paymentId && (account === undefined || each.account === account));
  }

  private totalOf(page: FakePage): number {
    return page.lines.reduce((sum, line) => sum + line.unitAmount * line.quantity, 0);
  }

  private paymentAsReturned(page: FakePage): object {
    const total = this.totalOf(page);
    return {
      id: page.paymentIntent,
      object: 'payment_intent',
      status: page.paymentStatus,
      amount: total,
      amount_received: page.paymentStatus === 'succeeded' ? total : 0,
      metadata: page.paymentMetadata,
    };
  }

  private pageAsReturned(page: FakePage, expand: string[]): object {
    return {
      id: page.id,
      object: 'checkout.session',
      url: page.url,
      success_url: page.successUrl,
      cancel_url: page.cancelUrl,
      expires_at: page.expiresAt,
      metadata: page.metadata,
      status: page.paymentIntent ? 'complete' : 'open',
      payment_status: 'unpaid',
      payment_intent: page.paymentIntent,
      customer_details: page.customer ? { email: page.customer.email, name: page.customer.name } : null,
      line_items: expand.includes('line_items')
        ? {
            object: 'list',
            data: page.lines.map((line) => ({
              object: 'item',
              description: line.description,
              quantity: line.quantity,
              amount_subtotal: line.unitAmount * line.quantity,
              amount_total: line.unitAmount * line.quantity,
              metadata: line.metadata,
              price: { object: 'price', unit_amount: line.unitAmount },
            })),
          }
        : undefined,
    };
  }
}
