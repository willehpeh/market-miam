import { describe, expect, it } from 'vitest';
import {
  DomainEvent,
  InMemoryDataEncryptionKeyStore,
  InMemoryEventStore,
  PersonalDataEncryption,
  ShreddingEventStore,
  SubjectKeys,
} from '@market-miam/event-sourcing';
import { marketDaysPersonalDataFields } from '@market-miam/market-days';

function shreddingStore() {
  const inner = new InMemoryEventStore();
  const keys = new InMemoryDataEncryptionKeyStore();
  return { store: new ShreddingEventStore(inner, new PersonalDataEncryption(marketDaysPersonalDataFields, new SubjectKeys(keys, 'vendorId', {}))), inner };
}

describe('marketDaysPersonalDataFields', () => {
  it('encrypts name, description and phone of StorefrontInformationEdited at rest', async () => {
    const { store, inner } = shreddingStore();
    const edited: DomainEvent = {
      type: 'StorefrontInformationEdited',
      payload: { name: 'Chez Marie', description: 'Pains et viennoiseries', phone: '0600000000' },
      version: 1,
    };

    await store.append('storefront-v1', [edited], 0, { vendorId: 'v1' });

    const [atRest] = await inner.load('storefront-v1');
    expect(atRest.payload['name']).toMatch(/^enc:v2:/);
    expect(atRest.payload['description']).toMatch(/^enc:v2:/);
    expect(atRest.payload['phone']).toMatch(/^enc:v2:/);

    const [loaded] = await store.load('storefront-v1');
    expect(loaded.payload).toEqual({ name: 'Chez Marie', description: 'Pains et viennoiseries', phone: '0600000000' });
  });
});
