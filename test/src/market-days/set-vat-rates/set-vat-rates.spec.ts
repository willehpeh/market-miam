import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { Catalogues } from '@market-miam/market-days';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { seedCatalogue } from '../../seed-catalogue';

class SetVatRates {
  constructor(readonly params: { vendorId: string; usualVatBasisPoints: number; dishVatBasisPoints: Record<string, number> }) {}
}

class SetVatRatesHandler {
  constructor(readonly catalogues: Catalogues) {}

  async execute(command: SetVatRates): Promise<void> {
    void command;
  }
}

describe('Set VAT rates', () => {
  let store: InMemoryEventStore;
  let handler: SetVatRatesHandler;

  beforeEach(() => {
    store = new InMemoryEventStore();
    seedCatalogue(store, 'vendor-1', 'curry', 'chai');
    handler = new SetVatRatesHandler(new Catalogues(new VendorScopedEvents(store)));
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
});
