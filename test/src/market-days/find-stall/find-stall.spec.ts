import {
  FindStall,
  FindStallHandler,
  InMemoryMarketScheduleViews,
  InMemorySubdomainRegistry,
  InMemoryVendorLegalIdentityViews,
  InMemoryVendorStorefrontViews,
  VendorLegalIdentityView,
} from '@market-miam/market-days';

const legalIdentity: VendorLegalIdentityView = {
  siret: '73282932000074',
  siren: '732829320',
  vatNumber: null,
  legalName: 'Marie Dupont',
  street: '12 rue des Lilas',
  codePostal: '75011',
  town: 'Paris',
  contactEmail: 'contact@chezmarie.test',
  phone: '01 23 45 67 89',
  vatRegime: 'franchise',
  mediatorName: null,
  mediatorUrl: null,
  legalForm: null,
  shareCapital: null,
  registryCity: null,
  legalRepresentative: null,
};

describe('Find Stall', () => {
  let storefronts: InMemoryVendorStorefrontViews;
  let subdomains: InMemorySubdomainRegistry;
  let schedules: InMemoryMarketScheduleViews;
  let legalIdentities: InMemoryVendorLegalIdentityViews;

  beforeEach(async () => {
    storefronts = new InMemoryVendorStorefrontViews();
    subdomains = new InMemorySubdomainRegistry();
    schedules = new InMemoryMarketScheduleViews();
    legalIdentities = new InMemoryVendorLegalIdentityViews();
    await storefronts.open('vendor-id');
    await storefronts.editInformation('vendor-id', { name: 'Chez Marie', description: '', phone: '' });
    await subdomains.register('chez-marie', 'vendor-id');
    await schedules.recordSchedule({
      scheduleId: 'schedule-1',
      marketId: 'belleville',
      market: { name: 'Marché de Belleville', codePostal: '75011', town: 'Paris' },
      startDate: '2026-11-03',
      days: [{ day: 'TUE', startTime: '08:00', endTime: '14:00' }],
      frequency: { weeks: 1 },
    }, 'vendor-id');
  });

  const findStall = () =>
    new FindStallHandler(storefronts, subdomains, schedules, legalIdentities).execute(new FindStall('vendor-id', 'belleville'));

  it('answers the stall by its storefront’s name and subdomain, at its market, with the contact of its mentions légales', async () => {
    await legalIdentities.provide('vendor-id', legalIdentity);

    expect(await findStall()).toEqual({
      name: 'Chez Marie',
      subdomain: 'chez-marie',
      market: 'Marché de Belleville',
      contactEmail: 'contact@chezmarie.test',
    });
  });

  it('answers no contact for a vendor with no mentions légales yet', async () => {
    expect(await findStall()).not.toHaveProperty('contactEmail');
  });
});
