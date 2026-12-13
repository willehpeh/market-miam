import { createHash } from 'node:crypto';

export class Fingerprint {
  constructor(private readonly parts: string[]) {}

  value(): string {
    return createHash('sha256').update(JSON.stringify(this.parts)).digest('hex');
  }
}
