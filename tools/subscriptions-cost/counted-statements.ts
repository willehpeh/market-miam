import { Client } from 'pg';

const KINDS = {
  'events recorded (statements)': /INSERT INTO events/,
  'polls that load events': /FROM events WHERE global_position >/,
  'checkpoint rows written': /^\s*(UPDATE|INSERT INTO) checkpoints/,
  'checkpoints read one by one': /SELECT position FROM checkpoints/,
  'head of the log read': /AS head FROM events/,
  'every stored checkpoint read at once': /json_object_agg\(subscription_name/,
  transactions: /^BEGIN/,
};

export class CountedStatements {
  static fromNowOn(): CountedStatements {
    const counted = new CountedStatements();
    const send = Client.prototype.query;
    Client.prototype.query = function (this: Client, ...sent: unknown[]) {
      counted.count(sent[0]);
      return Reflect.apply(send, this, sent);
    } as typeof send;
    return counted;
  }

  private readonly texts: string[] = [];

  byKind(): Record<string, number> {
    const ofKind = Object.entries(KINDS).map(([kind, pattern]) => [kind, this.texts.filter((text) => pattern.test(text)).length]);
    return { 'every statement': this.texts.length, ...Object.fromEntries(ofKind) };
  }

  private count(statement: unknown): void {
    this.texts.push(typeof statement === 'string' ? statement : String((statement as { text?: string }).text));
  }
}
