import { InMemoryEventStore } from '@market-miam/event-sourcing';

export async function tamperWithTheEmailOf(streamId: string, store: InMemoryEventStore): Promise<void> {
  const [stored] = await store.load(streamId);
  const [, , iv, tag, ciphertext] = (stored.payload['email'] as string).split(':');
  const bytes = Buffer.from(ciphertext, 'base64');
  bytes[0] ^= 0xff;
  stored.payload['email'] = `enc:v2:${iv}:${tag}:${bytes.toString('base64')}`;
}
