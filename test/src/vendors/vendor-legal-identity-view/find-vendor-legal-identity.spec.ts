import { FindVendorLegalIdentity, FindVendorLegalIdentityHandler, InMemoryVendorLegalIdentityViews, VendorLegalIdentityView } from '@market-miam/vendors';

const IDENTITY: VendorLegalIdentityView = {
  siret: '79443187400019',
  siren: '794431874',
  vatNumber: null,
  legalName: 'Chez Marie',
  street: '1 rue du Marché',
  codePostal: '75011',
  town: 'Paris',
  contactEmail: 'marie@example.com',
  phone: '+33123456789',
  vatRegime: 'franchise-en-base',
  mediatorName: null,
  mediatorUrl: null,
  legalForm: null,
  shareCapital: null,
  registryCity: null,
  legalRepresentative: null,
};

describe('FindVendorLegalIdentity', () => {
  let views: InMemoryVendorLegalIdentityViews;

  beforeEach(async () => {
    views = new InMemoryVendorLegalIdentityViews();
    await views.provide('vendor-with-an-identity', IDENTITY);
  });

  const identityOr = async (vendorId: string, alternative: string) =>
    (await new FindVendorLegalIdentityHandler(views).execute(new FindVendorLegalIdentity(vendorId))).orElse(() => alternative);

  it('answers no identity for a vendor who has provided none, beside a vendor who has', async () => {
    await expect(identityOr('vendor-without', 'no identity')).resolves.toBe('no identity');
  });

  it('answers the identity of a vendor who has provided one', async () => {
    await expect(identityOr('vendor-with-an-identity', 'no identity')).resolves.toEqual(IDENTITY);
  });
});
