import {
  FindLegalNotice,
  FindLegalNoticeHandler,
  InMemoryVendorLegalIdentityViews,
  VendorLegalIdentityView,
} from '@market-miam/market-days';

const soleTrader: VendorLegalIdentityView = {
  siret: '73282932000074',
  siren: '732829320',
  vatNumber: 'FR44732829320',
  legalName: 'Marie Dupont',
  street: '12 rue des Halles',
  codePostal: '75001',
  town: 'Paris',
  contactEmail: 'contact@acme-bakery.fr',
  phone: '+33612345678',
  vatRegime: 'assujetti',
  mediatorName: null,
  mediatorUrl: null,
  legalForm: null,
  shareCapital: null,
  registryCity: null,
  legalRepresentative: null,
};

describe('FindLegalNotice', () => {
  let identities: InMemoryVendorLegalIdentityViews;
  let handler: FindLegalNoticeHandler;

  beforeEach(() => {
    identities = new InMemoryVendorLegalIdentityViews();
    handler = new FindLegalNoticeHandler(identities);
  });

  it('names a sole trader as publisher and as publication director, at one address', async () => {
    await identities.provide('vendor-id', soleTrader);

    expect(await handler.execute(new FindLegalNotice('vendor-id'))).toEqual({
      legalName: 'Marie Dupont',
      address: '12 rue des Halles, 75001 Paris',
      siret: '73282932000074',
      contactEmail: 'contact@acme-bakery.fr',
      phone: '+33612345678',
      publicationDirector: 'Marie Dupont',
      vatRegime: 'assujetti',
      vatNumber: 'FR44732829320',
      company: null,
      mediator: null,
    });
  });

  it('answers no notice for a vendor who has not provided a legal identity', async () => {
    expect(await handler.execute(new FindLegalNotice('vendor-id'))).toBeUndefined();
  });
});
