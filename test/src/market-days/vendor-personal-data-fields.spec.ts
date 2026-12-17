import { describe, expect, it } from 'vitest';
import {
  DomainEvent,
  InMemoryDataEncryptionKeyStore,
  InMemoryEventStore,
  PersonalDataEncryption,
  ShreddingEventStore,
  SubjectKeys,
  KeyName,
} from '@market-miam/event-sourcing';
import { vendorPersonalDataFields, vendorKeyScopes } from '@market-miam/market-days';

// Guards the real registry against a silent typo: a mis-named field or event type
// would leave PII plaintext at rest, and a plain round-trip test wouldn't notice
// (plaintext in = plaintext out). So assert the ciphertext is actually there.
function shreddingStore() {
  const inner = new InMemoryEventStore();
  const keys = new InMemoryDataEncryptionKeyStore();
  return { store: new ShreddingEventStore(inner, new PersonalDataEncryption(vendorPersonalDataFields, new SubjectKeys(keys, 'vendorId', vendorKeyScopes))), inner, keys };
}

describe('vendorPersonalDataFields', () => {
  // The address an operator invited, kept with the vendor's key and shredded with it (ADR 0060).
  it('encrypts the email of VendorInvited at rest', async () => {
    const { store, inner } = shreddingStore();
    const invited: DomainEvent = {
      type: 'VendorInvited',
      payload: { vendorId: 'v1', invitedAt: '2026-11-11T09:00:00Z', email: 'marie@example.fr' },
      version: 1,
    };

    await store.append('vendor-v1', [invited], 0, { vendorId: 'v1' });

    const [atRest] = await inner.load('vendor-v1');
    expect(atRest.payload['email']).toMatch(/^enc:v2:/);
    const [loaded] = await store.load('vendor-v1');
    expect(loaded.payload).toEqual(invited.payload);
  });

  // A subdomain can name a person, as `chez-mohamed` does: shredded with the vendor's key (ADR 0065).
  it('encrypts the subdomain of VendorSubdomainAssigned at rest', async () => {
    const { store, inner } = shreddingStore();
    const assigned: DomainEvent = {
      type: 'VendorSubdomainAssigned',
      payload: { vendorId: 'v1', subdomain: 'chez-mohamed', assignedAt: '2026-11-14T09:00:00Z' },
      version: 1,
    };

    await store.append('vendor-v1', [assigned], 0, { vendorId: 'v1' });

    const [atRest] = await inner.load('vendor-v1');
    expect(atRest.payload['subdomain']).toMatch(/^enc:v2:/);
    const [loaded] = await store.load('vendor-v1');
    expect(loaded.payload).toEqual(assigned.payload);
  });

  it('encrypts the email of VendorRegistered at rest', async () => {
    const { store, inner } = shreddingStore();
    const registered: DomainEvent = {
      type: 'VendorRegistered',
      payload: { vendorId: 'v1', registeredAt: '2026-07-06T00:00:00Z', email: 'marie@example.fr' },
      version: 1,
    };

    await store.append('vendor-v1', [registered], 0, { vendorId: 'v1' });

    const [atRest] = await inner.load('vendor-v1');
    expect(atRest.payload['email']).toMatch(/^enc:v2:/);

    const [loaded] = await store.load('vendor-v1');
    expect(loaded.payload).toEqual({
      vendorId: 'v1',
      registeredAt: '2026-07-06T00:00:00Z',
      email: 'marie@example.fr',
    });
  });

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

  it('encrypts every field of VendorLegalIdentityProvided but the vendorId, under a key that outlives erasure', async () => {
    const { store, inner, keys } = shreddingStore();
    const payload = {
      vendorId: 'v1',
      siret: '73282932000074',
      siren: '732829320',
      vatNumber: 'FR44732829320',
      legalName: 'Chez Marie SARL',
      street: '12 rue des Halles',
      codePostal: '92330',
      town: 'Sceaux',
      contactEmail: 'contact@chez-marie.fr',
      phone: '0612345678',
      vatRegime: 'assujetti',
      mediatorName: 'CM2C',
      mediatorUrl: 'https://www.cm2c.net',
      legalForm: 'SARL',
      shareCapital: '5000',
      registryCity: 'Nanterre',
      legalRepresentative: 'Marie Dupont',
    };

    await store.append('vendor-v1', [{ type: 'VendorLegalIdentityProvided', payload, version: 1 }], 0, { vendorId: 'v1' });

    const [atRest] = await inner.load('vendor-v1');
    const { vendorId, ...personal } = atRest.payload;
    expect(vendorId).toBe('v1');
    for (const value of Object.values(personal)) {
      expect(value).toMatch(/^enc:v2:/);
    }

    await keys.shred(new KeyName('v1'));

    const [loaded] = await store.load('vendor-v1');
    expect(loaded.payload).toEqual(payload);
  });
});
