import { VatRatesScreenPageObject } from './vat-rates-screen.page-object';
import { FakeCatalogueFacade } from '../catalogue/fake.catalogue.facade';

describe('VatRatesScreen', () => {
  it('loads the catalogue on arrival', async () => {
    const catalogue = new FakeCatalogueFacade();

    await VatRatesScreenPageObject.render({ catalogue });

    expect(catalogue.loaded).toBe(true);
  });

  it('loads the catalogue again when the vendor retries after it failed to load', async () => {
    const catalogue = new FakeCatalogueFacade();
    catalogue.failed.set(true);
    const page = await VatRatesScreenPageObject.render({ catalogue });
    catalogue.loaded = false;

    page.retry();

    expect(catalogue.loaded).toBe(true);
  });

  it('shows the default rate', async () => {
    const catalogue = new FakeCatalogueFacade();
    catalogue.vatRates.set({ usualVatBasisPoints: 550, dishVatBasisPoints: {} });

    const page = await VatRatesScreenPageObject.render({ catalogue });

    expect(page.defaultRate()).toHaveTextContent('5,5 %');
  });

  it('says it is loading while the catalogue loads', async () => {
    const catalogue = new FakeCatalogueFacade();
    catalogue.loading.set(true);

    const page = await VatRatesScreenPageObject.render({ catalogue });

    expect(page.loadingStatus()).toBeInTheDocument();
  });
});
