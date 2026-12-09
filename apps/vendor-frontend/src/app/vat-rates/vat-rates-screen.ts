import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Card } from '../core/card';
import { CatalogueFacade } from '../catalogue/catalogue.facade';

@Component({
  selector: 'mm-vat-rates-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card],
  template: `
    <mm-card back="/dashboard">
      <h1 class="text-xl leading-tight">Vos taux de TVA</h1>
    </mm-card>
  `
})
export class VatRatesScreen {
  private readonly catalogue = inject(CatalogueFacade);

  constructor() {
    this.catalogue.load();
  }
}
