import { createHash } from 'node:crypto';

export class IdempotencyKey {
  private constructor(private readonly key: string) {}

  static of(orderId: string, kind: string): IdempotencyKey {
    const hash = createHash('sha1').update(`${orderId}/${kind}`).digest();
    hash[6] = (hash[6] & 0x0f) | 0x50;
    hash[8] = (hash[8] & 0x3f) | 0x80;
    const hex = hash.subarray(0, 16).toString('hex');
    return new IdempotencyKey([hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-'));
  }

  value(): string {
    return this.key;
  }
}
