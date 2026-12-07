export interface DecryptionKey {
  decrypt(ciphertext: string, additional: Buffer): string;
}
