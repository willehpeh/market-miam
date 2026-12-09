import { VatRatesScreenPageObject } from './vat-rates-screen.page-object';
import { FakeCatalogueFacade } from '../catalogue/fake.catalogue.facade';

describe('VatRatesScreen', () => {
  it('loads the catalogue on arrival', async () => {
    const catalogue = new FakeCatalogueFacade();

    await VatRatesScreenPageObject.render({ catalogue });

    expect(catalogue.loaded).toBe(true);
  });

  it('says it is loading while the catalogue loads', async () => {
    const catalogue = new FakeCatalogueFacade();
    catalogue.loading.set(true);

    const page = await VatRatesScreenPageObject.render({ catalogue });

    expect(page.loadingStatus()).toBeInTheDocument();
  });
});
