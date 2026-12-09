import { render, RenderResult, screen, within } from '@testing-library/angular';
import { provideRouter } from '@angular/router';
import { PageObject } from '../core/page-object';
import { VatRatesScreen } from './vat-rates-screen';
import { CatalogueFacade } from '../catalogue/catalogue.facade';
import { FakeCatalogueFacade } from '../catalogue/fake.catalogue.facade';

// The vendor's VAT rates as they set them: the default rate, a group for each other rate, the
// sheets that change them, and Enregistrer (ADR 0062).
export class VatRatesScreenPageObject extends PageObject<VatRatesScreen> {
  private constructor(view: RenderResult<VatRatesScreen>) {
    super(view);
  }

  static async render({ catalogue = new FakeCatalogueFacade() }: { catalogue?: CatalogueFacade } = {}) {
    const view = await render(VatRatesScreen, {
      providers: [provideRouter([]), { provide: CatalogueFacade, useValue: catalogue }],
    });
    return new VatRatesScreenPageObject(view);
  }

  retry(): this {
    return this.press(screen.getByRole('button', { name: /réessayer/i }));
  }

  defaultRate(): HTMLElement {
    return screen.getByRole('region', { name: /taux par défaut/i });
  }

  queryGroup(rate: string): HTMLElement | null {
    return screen.queryByRole('region', { name: rate });
  }

  groupDishes(rate: string): string[] {
    return within(screen.getByRole('region', { name: rate })).getAllByRole('listitem').map(item => item.textContent?.trim() ?? '');
  }

  save(): this {
    return this.press(screen.getByRole('button', { name: /enregistrer/i }));
  }

  changeDefaultRate(): this {
    return this.press(screen.getByRole('button', { name: /modifier le taux par défaut/i }));
  }

  addRate(): this {
    return this.press(screen.getByRole('button', { name: /ajouter un autre taux/i }));
  }

  offeredRates(): string[] {
    return within(this.sheet()).getAllByRole('radio').map(radio => radio.closest('label')?.textContent?.trim() ?? '');
  }

  rateChoice(rate: string): HTMLElement {
    return within(this.sheet()).getByRole('radio', { name: rate });
  }

  pickRate(rate: string): this {
    return this.press(within(this.sheet()).getByRole('radio', { name: rate }));
  }

  manage(rate: string): this {
    return this.press(screen.getByRole('button', { name: `Gérer les plats à ${ rate }` }));
  }

  chooseDishes(): this {
    return this.press(within(this.sheet()).getByRole('button', { name: /choisir les plats/i }));
  }

  dishChoice(name: string): HTMLElement {
    return within(this.sheet()).getByRole('checkbox', { name: new RegExp(name) });
  }

  toggleDish(name: string): this {
    return this.press(within(this.sheet()).getByRole('checkbox', { name: new RegExp(name) }));
  }

  typeOtherRate(percentage: string): this {
    return this.type(within(this.sheet()).getByRole('textbox', { name: /autre taux/i }), percentage);
  }

  confirm(): this {
    return this.press(within(this.sheet()).getByRole('button', { name: /valider/i }));
  }

  queryFoldNotice(): HTMLElement | null {
    return within(this.sheet()).queryByRole('note');
  }

  queryRefusal(): HTMLElement | null {
    return within(this.sheet()).queryByRole('alert');
  }

  cancel(): this {
    return this.press(within(this.sheet()).getByRole('button', { name: /annuler/i }));
  }

  querySheet(): HTMLElement | null {
    return screen.queryByRole('dialog');
  }

  private sheet(): HTMLElement {
    return screen.getByRole('dialog');
  }

  loadingStatus(): HTMLElement {
    return screen.getByRole('status', { name: /chargement/i });
  }
}
