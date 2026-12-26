import { randomUUID } from 'node:crypto';
import { createServer, IncomingMessage, Server, ServerResponse } from 'node:http';
import { AddressInfo } from 'node:net';

export const FAKE_BREVO_KEY = 'xkeysib-fake';

export type BrevoSend = {
  sender: { name?: string; email: string };
  replyTo?: { email: string };
  to: { email: string }[];
  subject: string;
  textContent: string;
  htmlContent: string;
  headers?: Record<string, string>;
  tags?: string[];
};

async function bodyOf(req: IncomingMessage): Promise<string> {
  let body = '';
  for await (const chunk of req) body += chunk;
  return body;
}

export class FakeBrevo {
  private server!: Server;
  private readonly delivered: BrevoSend[] = [];
  private readonly idempotencyKeys = new Set<string>();
  private everyCallAnswered?: number;
  private creditsLeft = true;
  private readonly refusedAddresses = new Set<string>();

  async start(): Promise<string> {
    this.server = createServer((req, res) => void this.handle(req, res));
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}/`;
  }

  stop(): Promise<void> {
    return new Promise((resolve) => this.server.close(() => resolve()));
  }

  sent(): BrevoSend[] {
    return [...this.delivered];
  }

  recipients(): string[] {
    return this.delivered.flatMap(({ to }) => to.map(({ email }) => email));
  }

  answerEveryCallWith(status: number): void {
    this.everyCallAnswered = status;
  }

  goUnreachable(): void {
    this.everyCallAnswered = 503;
  }

  comeBack(): void {
    this.everyCallAnswered = undefined;
  }

  refuseAddress(email: string): void {
    this.refusedAddresses.add(email);
  }

  runOutOfCredits(): void {
    this.creditsLeft = false;
  }

  addCredits(): void {
    this.creditsLeft = true;
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const body = await bodyOf(req);
    if (this.everyCallAnswered !== undefined) {
      return this.answer(res, this.everyCallAnswered, { code: 'unavailable', message: 'Answered as told' });
    }
    if (req.method !== 'POST' || req.url !== '/v3/smtp/email') {
      return this.answer(res, 404, { code: 'not_found', message: 'Unknown route' });
    }
    if (req.headers['api-key'] !== FAKE_BREVO_KEY) {
      return this.answer(res, 401, { code: 'unauthorized', message: 'Key not found' });
    }
    if (!this.creditsLeft) {
      return this.answer(res, 400, { code: 'not_enough_credits', message: 'Not enough credits' });
    }
    const send = JSON.parse(body) as BrevoSend;
    if (send.to.some(({ email }) => this.refusedAddresses.has(email))) {
      return this.answer(res, 400, { code: 'invalid_parameter', message: 'email is not valid in to' });
    }
    const idempotencyKey = send.headers?.['idempotencyKey'];
    if (idempotencyKey !== undefined && this.idempotencyKeys.has(idempotencyKey)) {
      return this.answer(res, 400, { code: 'duplicate_parameter', message: 'Email for the idempotency key has already been processed' });
    }
    if (idempotencyKey !== undefined) {
      this.idempotencyKeys.add(idempotencyKey);
    }
    this.delivered.push(send);
    return this.answer(res, 201, { messageId: `<${randomUUID()}@fake-brevo.test>` });
  }

  private answer(res: ServerResponse, status: number, body: object): void {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  }
}
