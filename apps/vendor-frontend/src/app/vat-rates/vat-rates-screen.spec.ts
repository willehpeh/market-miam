import { VatRatesScreenPageObject } from './vat-rates-screen.page-object';
import { catalogueOf, FakeCatalogueFacade } from '../catalogue/fake.catalogue.facade';
import { catalogueItem } from '../catalogue/catalogue-item.builder';

const stall = () => catalogueOf(
  catalogueItem({ itemId: 'curry', name: 'Curry de légumes' }),
  catalogueItem({ itemId: 'chai', name: 'Chaï maison' }),
  catalogueItem({ itemId: 'lassi', name: 'Lassi mangue' }),
  catalogueItem({ itemId: 'biere', name: 'Bière Kingfisher' }),
);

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

  it('shows a group for each other rate, listing its dishes', async () => {
    const catalogue = stall();
    catalogue.vatRates.set({ usualVatBasisPoints: 550, dishVatBasisPoints: { chai: 1000, lassi: 1000, biere: 2000 } });

    const page = await VatRatesScreenPageObject.render({ catalogue });

    expect(page.groupDishes('10 %')).toEqual(['Chaï maison', 'Lassi mangue']);
    expect(page.groupDishes('20 %')).toEqual(['Bière Kingfisher']);
  });

  it('starts a vendor who has saved no rates at 5,5 % by default', async () => {
    const page = await VatRatesScreenPageObject.render({ catalogue: stall() });

    expect(page.defaultRate()).toHaveTextContent('5,5 %');
  });

  it('changes the default rate to the one the vendor picks', async () => {
    const page = await VatRatesScreenPageObject.render({ catalogue: stall() });

    page.changeDefaultRate().pickRate('10 %').confirm();

    expect(page.defaultRate()).toHaveTextContent('10 %');
  });

  it('keeps the default rate when the vendor cancels its sheet', async () => {
    const page = await VatRatesScreenPageObject.render({ catalogue: stall() });

    page.changeDefaultRate().pickRate('10 %').cancel();

    expect(page.querySheet()).not.toBeInTheDocument();
    expect(page.defaultRate()).toHaveTextContent('5,5 %');
  });

  it('folds a group into the default rate when the default moves to its rate', async () => {
    const catalogue = stall();
    catalogue.vatRates.set({ usualVatBasisPoints: 550, dishVatBasisPoints: { chai: 1000, lassi: 1000, biere: 2000 } });
    const page = await VatRatesScreenPageObject.render({ catalogue });

    page.changeDefaultRate().pickRate('10 %').confirm();

    expect(page.queryGroup('10 %')).not.toBeInTheDocument();
    expect(page.groupDishes('20 %')).toEqual(['Bière Kingfisher']);
  });

  it('warns, before the vendor confirms, that a group will join the default rate', async () => {
    const catalogue = stall();
    catalogue.vatRates.set({ usualVatBasisPoints: 550, dishVatBasisPoints: { chai: 1000 } });
    const page = await VatRatesScreenPageObject.render({ catalogue });

    page.changeDefaultRate().pickRate('10 %');

    expect(page.queryFoldNotice()).toBeInTheDocument();
  });

  it('offers a new group only the rates not yet in use', async () => {
    const catalogue = stall();
    catalogue.vatRates.set({ usualVatBasisPoints: 550, dishVatBasisPoints: { chai: 1000 } });
    const page = await VatRatesScreenPageObject.render({ catalogue });

    page.addRate();

    expect(page.offeredRates()).toContain('20 %');
    expect(page.offeredRates()).not.toContain('5,5 %');
    expect(page.offeredRates()).not.toContain('10 %');
  });

  it('adds a group at the new rate with the dishes the vendor ticks', async () => {
    const page = await VatRatesScreenPageObject.render({ catalogue: stall() });

    page.addRate().pickRate('20 %').chooseDishes().toggleDish('Bière Kingfisher').confirm();

    expect(page.groupDishes('20 %')).toEqual(['Bière Kingfisher']);
  });

  it('puts a dish the vendor unticks from a group back at the default rate', async () => {
    const catalogue = stall();
    catalogue.vatRates.set({ usualVatBasisPoints: 550, dishVatBasisPoints: { chai: 1000, lassi: 1000 } });
    const page = await VatRatesScreenPageObject.render({ catalogue });

    page.manage('10 %').toggleDish('Lassi mangue').confirm();

    expect(page.groupDishes('10 %')).toEqual(['Chaï maison']);
  });

  it('says which rate a dish of another group is at, and moves it to the group it is ticked in', async () => {
    const catalogue = stall();
    catalogue.vatRates.set({ usualVatBasisPoints: 550, dishVatBasisPoints: { chai: 1000, biere: 2000 } });
    const page = await VatRatesScreenPageObject.render({ catalogue });

    page.manage('20 %');
    expect(page.dishChoice('Chaï maison')).toHaveAccessibleName(/10 %/);
    page.toggleDish('Chaï maison').confirm();

    expect(page.groupDishes('20 %')).toEqual(['Chaï maison', 'Bière Kingfisher']);
  });

  it('takes another rate, typed with a comma', async () => {
    const page = await VatRatesScreenPageObject.render({ catalogue: stall() });

    page.changeDefaultRate().pickRate('Autre taux').typeOtherRate('7,5').confirm();

    expect(page.defaultRate()).toHaveTextContent('7,5 %');
  });

  it.each(['21', '5,55', '-1', 'cinq'])('refuses %s as another rate, keeping the vendor on the sheet', async percentage => {
    const page = await VatRatesScreenPageObject.render({ catalogue: stall() });

    page.changeDefaultRate().pickRate('Autre taux').typeOtherRate(percentage).confirm();

    expect(page.queryRefusal()).toBeInTheDocument();
    expect(page.defaultRate()).toHaveTextContent('5,5 %');
  });

  it('adds a group at another rate the vendor types', async () => {
    const page = await VatRatesScreenPageObject.render({ catalogue: stall() });

    page.addRate().pickRate('Autre taux').typeOtherRate('7').chooseDishes().toggleDish('Chaï maison').confirm();

    expect(page.groupDishes('7 %')).toEqual(['Chaï maison']);
  });

  it('saves the default rate and the rate of each grouped dish', async () => {
    const catalogue = stall();
    catalogue.vatRates.set({ usualVatBasisPoints: 550, dishVatBasisPoints: { chai: 1000 } });
    const page = await VatRatesScreenPageObject.render({ catalogue });

    page.changeDefaultRate().pickRate('20 %').confirm().save();

    expect(catalogue.savedVatRates).toEqual({ usualVatBasisPoints: 2000, dishVatBasisPoints: { chai: 1000 } });
  });

  it.each<[string, (page: VatRatesScreenPageObject) => VatRatesScreenPageObject]>([
    ['a group’s dish sheet', page => page.manage('10 %').toggleDish('Chaï maison')],
    ['the new rate sheet', page => page.addRate()],
  ])('closes %s on Annuler, changing nothing', async (_sheet, open) => {
    const catalogue = stall();
    catalogue.vatRates.set({ usualVatBasisPoints: 550, dishVatBasisPoints: { chai: 1000 } });
    const page = await VatRatesScreenPageObject.render({ catalogue });

    open(page).cancel();

    expect(page.querySheet()).not.toBeInTheDocument();
    expect(page.groupDishes('10 %')).toEqual(['Chaï maison']);
  });

  it('starts a new group on another rate once every offered rate is in use', async () => {
    const catalogue = stall();
    catalogue.vatRates.set({ usualVatBasisPoints: 550, dishVatBasisPoints: { chai: 1000, biere: 2000 } });
    const page = await VatRatesScreenPageObject.render({ catalogue });

    page.addRate();

    expect(page.rateChoice('Autre taux')).toBeChecked();
  });

  it.each(['5,5', '10'])('refuses %s, a rate already in use, for a new group', async percentage => {
    const catalogue = stall();
    catalogue.vatRates.set({ usualVatBasisPoints: 550, dishVatBasisPoints: { chai: 1000 } });
    const page = await VatRatesScreenPageObject.render({ catalogue });

    page.addRate().pickRate('Autre taux').typeOtherRate(percentage).chooseDishes();

    expect(page.queryRefusal()).toBeInTheDocument();
  });

  it('says it is loading while the catalogue loads', async () => {
    const catalogue = new FakeCatalogueFacade();
    catalogue.loading.set(true);

    const page = await VatRatesScreenPageObject.render({ catalogue });

    expect(page.loadingStatus()).toBeInTheDocument();
  });
});
