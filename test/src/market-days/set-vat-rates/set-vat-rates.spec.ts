import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { Catalogues, NoSuchItemError, SetVatRates, SetVatRatesHandler, RecordedVendorLegalIdentities, VatRegimeNotDeclaredError, VendorUnderFranchiseError, Vendors } from '@market-miam/market-days';
import { InvalidVatRateError, VendorScopedEvents } from '@market-miam/shared-kernel';
import { seedCatalogue } from '../../seed-catalogue';
import { catalogueStream, itemRetired, vatRatesSet } from '../catalogue-events';
import { legalIdentityProvided, vendorStream } from '../vendor-events';

describe('Set VAT rates', () => {
  let store: InMemoryEventStore;
  let handler: SetVatRatesHandler;

  beforeEach(() => {
    store = new InMemoryEventStore();
    seedCatalogue(store, 'vendor-1', 'curry', 'chai');
    store.seedWith(vendorStream('vendor-1'), [legalIdentityProvided('vendor-1', { vatRegime: 'assujetti' })], { vendorId: 'vendor-1' });
    handler = new SetVatRatesHandler(new Catalogues(new VendorScopedEvents(store)), new RecordedVendorLegalIdentities(new Vendors(new VendorScopedEvents(store))));
  });

  it('records the usual rate, and the rate of each dish that differs from it', async () => {
    await handler.execute(new SetVatRates({ vendorId: 'vendor-1', usualVatBasisPoints: 550, dishVatBasisPoints: { chai: 1000 } }));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        streamId: 'catalogue-vendor-1',
        type: 'VatRatesSet',
        payload: { usualVatBasisPoints: 550, dishVatBasisPoints: { chai: 1000 } },
      }),
    ]);
  });

  it.each<{ usualVatBasisPoints: number; dishVatBasisPoints: Record<string, number> }>([
    { usualVatBasisPoints: -10, dishVatBasisPoints: {} },
    { usualVatBasisPoints: 2010, dishVatBasisPoints: {} },
    { usualVatBasisPoints: 555, dishVatBasisPoints: {} },
    { usualVatBasisPoints: 550, dishVatBasisPoints: { chai: 2010 } },
  ])('refuses a rate below 0, above 20 % or with more than one decimal: %o', async rates => {
    await expect(handler.execute(new SetVatRates({ vendorId: 'vendor-1', ...rates }))).rejects.toThrow(InvalidVatRateError);
    expect(store.newEvents()).toEqual([]);
  });

  it.each([0, 2000])('accepts a rate of %i basis points', async usualVatBasisPoints => {
    await handler.execute(new SetVatRates({ vendorId: 'vendor-1', usualVatBasisPoints, dishVatBasisPoints: {} }));

    expect(store.newEvents()).toEqual([expect.objectContaining({ type: 'VatRatesSet' })]);
  });

  it('refuses a rate for a dish not in the catalogue', async () => {
    const command = new SetVatRates({ vendorId: 'vendor-1', usualVatBasisPoints: 550, dishVatBasisPoints: { lassi: 1000 } });

    await expect(handler.execute(command)).rejects.toThrow(NoSuchItemError);
    expect(store.newEvents()).toEqual([]);
  });

  it('refuses a vendor under the franchise en base, recording nothing', async () => {
    store.seedWith(vendorStream('vendor-1'), [legalIdentityProvided('vendor-1', { vatRegime: 'franchise', vatNumber: null })], { vendorId: 'vendor-1' });

    await expect(handler.execute(new SetVatRates({ vendorId: 'vendor-1', usualVatBasisPoints: 550, dishVatBasisPoints: {} }))).rejects.toThrow(VendorUnderFranchiseError);
    expect(store.newEvents()).toEqual([]);
  });

  it('refuses a vendor yet to declare their VAT regime, recording nothing', async () => {
    seedCatalogue(store, 'vendor-2', 'curry');

    await expect(handler.execute(new SetVatRates({ vendorId: 'vendor-2', usualVatBasisPoints: 550, dishVatBasisPoints: {} }))).rejects.toThrow(VatRegimeNotDeclaredError);
    expect(store.newEvents()).toEqual([]);
  });

  it('records nothing when the rates are unchanged', async () => {
    store.seedWith(catalogueStream('vendor-1'), [vatRatesSet(550, { chai: 1000 })], { vendorId: 'vendor-1' });

    await handler.execute(new SetVatRates({ vendorId: 'vendor-1', usualVatBasisPoints: 550, dishVatBasisPoints: { chai: 1000 } }));

    expect(store.newEvents()).toEqual([]);
  });

  it('forgets the rate of a dish once it is retired', async () => {
    store.seedWith(catalogueStream('vendor-1'), [vatRatesSet(550, { chai: 1000 }), itemRetired('chai')], { vendorId: 'vendor-1' });

    await handler.execute(new SetVatRates({ vendorId: 'vendor-1', usualVatBasisPoints: 550, dishVatBasisPoints: {} }));

    expect(store.newEvents()).toEqual([]);
  });
});
