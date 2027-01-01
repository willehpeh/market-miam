import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { IncompleteCompanyDetailsError, IncompleteMediatorError, InvalidSiretError, MissingMediatorError, InvalidVatRegimeError, ProvideVendorLegalIdentityHandler, VendorErasedError, VendorNotRegisteredError, Vendors } from '@market-miam/vendors';
import { EmptyValueError, InvalidEmailError, InvalidPostalCodeError, InvalidUrlError } from '@market-miam/common';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { vendorErased, vendorInvited } from '../vendor-events';
import { TestProvideVendorLegalIdentity } from './test-data';

describe('Provide Vendor Legal Identity', () => {
  let store: InMemoryEventStore;
  let handler: ProvideVendorLegalIdentityHandler;

  beforeEach(() => {
    store = new InMemoryEventStore();
    handler = new ProvideVendorLegalIdentityHandler(new Vendors(new VendorScopedEvents(store)));
  });

  it('records the legal identity of a registered vendor, deriving the SIREN', async () => {
    registerVendor();
    const command = TestProvideVendorLegalIdentity.valid();

    await handler.execute(command);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'VendorLegalIdentityProvided',
        payload: {
          vendorId: 'vendor-id',
          siret: '73282932000074',
          siren: '732829320',
          vatNumber: 'FR44732829320',
          legalName: 'Marie Dupont',
          street: '12 rue des Halles',
          codePostal: '92330',
          town: 'Sceaux',
          contactEmail: 'contact@chez-marie.fr',
          phone: '06 12 34 56 78',
          vatRegime: 'assujetti',
          mediatorName: 'CM2C',
          mediatorUrl: 'https://www.cm2c.net',
          legalForm: null,
          shareCapital: null,
          registryCity: null,
          legalRepresentative: null,
        },
      }),
    ]);
  });

  it('records the business address as its street, code postal and town', async () => {
    registerVendor();

    await handler.execute(TestProvideVendorLegalIdentity.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        payload: expect.objectContaining({ street: '12 rue des Halles', codePostal: '92330', town: 'Sceaux' }),
      }),
    ]);
  });

  it('records the TVA number the vendor provides, not the one its SIRET would give', async () => {
    registerVendor();

    await handler.execute(TestProvideVendorLegalIdentity.with({ vatNumber: 'FR1A732829320' }));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ payload: expect.objectContaining({ vatRegime: 'assujetti', vatNumber: 'FR1A732829320' }) }),
    ]);
  });

  it('records no TVA number for a vendor under the franchise en base', async () => {
    registerVendor();

    await handler.execute(TestProvideVendorLegalIdentity.with({ vatRegime: 'franchise' }));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'VendorLegalIdentityProvided',
        payload: expect.objectContaining({ vatRegime: 'franchise', vatNumber: null }),
      }),
    ]);
  });

  it.each([
    { scenario: 'a SIRET that is too short', overrides: { siret: '7328293200007' }, error: InvalidSiretError },
    { scenario: 'a SIRET with a letter', overrides: { siret: '7328293200007A' }, error: InvalidSiretError },
    { scenario: 'a SIRET that fails its check digit', overrides: { siret: '73282932000075' }, error: InvalidSiretError },
    { scenario: 'a blank dénomination', overrides: { legalName: '  ' }, error: EmptyValueError },
    { scenario: 'a blank street', overrides: { street: '' }, error: EmptyValueError },
    { scenario: 'a blank town', overrides: { town: ' ' }, error: EmptyValueError },
    { scenario: 'a code postal of four digits', overrides: { codePostal: '9233' }, error: InvalidPostalCodeError },
    { scenario: 'a code postal with a letter, as a Corsican INSEE code does', overrides: { codePostal: '2A004' }, error: InvalidPostalCodeError },
    { scenario: 'a blank phone', overrides: { phone: ' ' }, error: EmptyValueError },
    { scenario: 'a malformed contact email', overrides: { contactEmail: 'contact@' }, error: InvalidEmailError },
    { scenario: 'a TVA regime that is neither assujetti nor franchise', overrides: { vatRegime: 'exonéré' }, error: InvalidVatRegimeError },
    { scenario: 'no médiateur', overrides: { mediatorName: null, mediatorUrl: null }, error: MissingMediatorError },
    { scenario: 'a médiateur named without a site', overrides: { mediatorName: 'CM2C', mediatorUrl: null }, error: IncompleteMediatorError },
    { scenario: 'a médiateur site without a name', overrides: { mediatorName: null, mediatorUrl: 'https://www.cm2c.net' }, error: IncompleteMediatorError },
    { scenario: 'a médiateur site that is not a URL', overrides: { mediatorName: 'CM2C', mediatorUrl: 'cm2c' }, error: InvalidUrlError },
    { scenario: 'société details with only a legal form', overrides: { legalForm: 'SARL' }, error: IncompleteCompanyDetailsError },
    {
      scenario: 'société details missing the representative',
      overrides: { legalForm: 'SARL', shareCapital: '5000', registryCity: 'Nanterre' },
      error: IncompleteCompanyDetailsError,
    },
    {
      scenario: 'société details with a blank capital',
      overrides: { legalForm: 'SARL', shareCapital: '  ', registryCity: 'Nanterre', legalRepresentative: 'Marie Dupont' },
      error: IncompleteCompanyDetailsError,
    },
  ])('rejects $scenario, recording nothing', async ({ overrides, error }) => {
    registerVendor();

    await expect(handler.execute(TestProvideVendorLegalIdentity.with(overrides))).rejects.toThrow(error);
    expect(store.newEvents()).toEqual([]);
  });

  it.each([
    { scenario: 'the SIREN of another business', vatNumber: 'FR44732829321', error: 'VatNumberOfAnotherSirenError' },
    { scenario: 'no FR in front', vatNumber: 'DE44732829320', error: 'InvalidVatNumberError' },
    { scenario: 'a digit missing', vatNumber: 'FR4473282932', error: 'InvalidVatNumberError' },
    { scenario: 'a key that is not two letters or digits', vatNumber: 'FR4-732829320', error: 'InvalidVatNumberError' },
    { scenario: 'nothing in it', vatNumber: '  ', error: 'InvalidVatNumberError' },
  ])('rejects a TVA number with $scenario, recording nothing', async ({ vatNumber, error }) => {
    registerVendor();

    await expect(handler.execute(TestProvideVendorLegalIdentity.with({ vatNumber }))).rejects.toMatchObject({ name: error });
    expect(store.newEvents()).toEqual([]);
  });

  it('rejects a vendor charging VAT who provides no TVA number, recording nothing', async () => {
    registerVendor();

    await expect(handler.execute(TestProvideVendorLegalIdentity.with({ vatNumber: null }))).rejects.toMatchObject({ name: 'MissingVatNumberError' });
    expect(store.newEvents()).toEqual([]);
  });

  it('accepts a TVA number typed with spaces and in lower case, recording it without spaces, in upper case', async () => {
    registerVendor();

    await handler.execute(TestProvideVendorLegalIdentity.with({ vatNumber: 'fr 1a 732 829 320' }));

    expect(store.newEvents()).toEqual([expect.objectContaining({ payload: expect.objectContaining({ vatNumber: 'FR1A732829320' }) })]);
  });

  it('ignores the TVA number sent by a vendor under the franchise en base, whatever it is', async () => {
    registerVendor();

    await handler.execute(TestProvideVendorLegalIdentity.with({ vatRegime: 'franchise', vatNumber: 'not a number' }));

    expect(store.newEvents()).toEqual([expect.objectContaining({ payload: expect.objectContaining({ vatNumber: null }) })]);
  });

  it('accepts a SIRET typed with spaces, recording it without them', async () => {
    registerVendor();

    await handler.execute(TestProvideVendorLegalIdentity.with({ siret: '732 829 320 00074' }));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ payload: expect.objectContaining({ siret: '73282932000074', siren: '732829320' }) }),
    ]);
  });

  it('raises nothing when the legal identity is unchanged', async () => {
    registerVendor();
    await handler.execute(TestProvideVendorLegalIdentity.valid());

    await handler.execute(TestProvideVendorLegalIdentity.valid());

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ type: 'VendorLegalIdentityProvided' }),
    ]);
  });

  it('records the whole identity again when any of it changes', async () => {
    registerVendor();
    await handler.execute(TestProvideVendorLegalIdentity.valid());

    await handler.execute(TestProvideVendorLegalIdentity.with({ street: '3 place du Marché' }));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ type: 'VendorLegalIdentityProvided' }),
      expect.objectContaining({
        type: 'VendorLegalIdentityProvided',
        payload: expect.objectContaining({ siret: '73282932000074', street: '3 place du Marché' }),
      }),
    ]);
  });

  it('records the details a société owes: legal form, capital, greffe and representative', async () => {
    registerVendor();
    const command = TestProvideVendorLegalIdentity.with({
      legalName: 'Chez Marie SARL',
      legalForm: 'SARL',
      shareCapital: '5000',
      registryCity: 'Nanterre',
      legalRepresentative: 'Marie Dupont',
    });

    await handler.execute(command);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        payload: expect.objectContaining({
          legalForm: 'SARL',
          shareCapital: '5000',
          registryCity: 'Nanterre',
          legalRepresentative: 'Marie Dupont',
        }),
      }),
    ]);
  });

  it('records the médiateur de la consommation the vendor subscribes to', async () => {
    registerVendor();

    await handler.execute(TestProvideVendorLegalIdentity.with({ mediatorName: 'CM2C', mediatorUrl: 'https://www.cm2c.net' }));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        payload: expect.objectContaining({ mediatorName: 'CM2C', mediatorUrl: 'https://www.cm2c.net' }),
      }),
    ]);
  });

  it('trims the dénomination, each part of the address and the phone', async () => {
    registerVendor();

    await handler.execute(TestProvideVendorLegalIdentity.with({
      legalName: '  Marie Dupont ',
      street: ' 12 rue des Halles  ',
      codePostal: ' 92330 ',
      town: ' Sceaux ',
      phone: ' 06 12 34 56 78 ',
    }));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        payload: expect.objectContaining({
          legalName: 'Marie Dupont',
          street: '12 rue des Halles',
          codePostal: '92330',
          town: 'Sceaux',
          phone: '06 12 34 56 78',
        }),
      }),
    ]);
  });

  it('rejects the legal identity of a vendor who has not registered', async () => {
    await expect(handler.execute(TestProvideVendorLegalIdentity.valid())).rejects.toThrow(VendorNotRegisteredError);
    expect(store.newEvents()).toEqual([]);
  });

  // Invited is not registered: the legal identity waits for the vendor's first sign-in.
  it('rejects the legal identity of a vendor only invited', async () => {
    store.seedWith('vendor-vendor-id', [vendorInvited()], { vendorId: 'vendor-id' });

    await expect(handler.execute(TestProvideVendorLegalIdentity.valid())).rejects.toThrow(VendorNotRegisteredError);
    expect(store.newEvents()).toEqual([]);
  });

  it('refuses a legal identity from an erased vendor', async () => {
    registerVendor();
    store.seedWith('vendor-vendor-id', [vendorErased('vendor-id', '2026-10-04T09:00:00.000Z')], { vendorId: 'vendor-id' });

    await expect(handler.execute(TestProvideVendorLegalIdentity.valid())).rejects.toThrow(VendorErasedError);
    expect(store.newEvents()).toEqual([]);
  });

  function registerVendor() {
    store.seedWith('vendor-vendor-id', [{
      type: 'VendorRegistered',
      payload: { vendorId: 'vendor-id', registeredAt: '2026-09-01T08:00:00.000Z', email: 'marie@example.fr' },
      version: 1,
    }], { vendorId: 'vendor-id' });
  }
});
