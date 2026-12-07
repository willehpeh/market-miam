import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { DecryptionKey } from './decryption-key';

export class DataKey implements DecryptionKey {
  constructor(private readonly material: Buffer) {}

  encrypt(value: string, additional: Buffer): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.material, iv);
    cipher.setAAD(additional);
    const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString('base64')).join(':');
  }

  decrypt(ciphertext: string, additional: Buffer): string {
    const [iv, tag, encrypted] = ciphertext.split(':').map((part) => Buffer.from(part, 'base64'));
    const decipher = createDecipheriv('aes-256-gcm', this.material, iv);
    decipher.setAAD(additional);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
  }
}
