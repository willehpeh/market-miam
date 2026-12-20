import { InMemoryVendorLegalIdentityViews, VendorLegalIdentityView, VendorLegalIdentityViews } from '@market-miam/market-days';

type LegalNotice = {
  legalName: string;
  address: string;
  siret: string;
  contactEmail: string;
  phone: string;
  publicationDirector: string;
  vatRegime: string;
  vatNumber: string | null;
  company: { legalForm: string; shareCapital: string; registryCity: string; siren: string } | null;
  mediator: { name: string; url: string } | null;
};

class FindLegalNotice {
  constructor(public readonly vendorId: string) {}
}

class FindLegalNoticeHandler {
  constructor(private readonly identities: VendorLegalIdentityViews) {}

  async execute(query: FindLegalNotice): Promise<LegalNotice | undefined> {
    return undefined;
  }
}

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
