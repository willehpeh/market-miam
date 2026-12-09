import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Card } from '../core/card';
import { Spinner } from '../core/spinner';
import { Feeds } from '../core/feeds';
import { CatalogueFacade } from '../catalogue/catalogue.facade';
import { VatRate } from './vat-rate';

@Component({
  selector: 'mm-vat-rates-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card, Spinner],
  template: `
    <mm-card back="/dashboard">
      <h1 class="text-xl leading-tight">Vos taux de TVA</h1>

      @if (feeds.loading()) {
        <div class="mx-auto grid h-32 place-items-center">
          <mm-spinner label="Chargement de vos taux…" />
        </div>
      } @else if (feeds.failed()) {
        <p class="mt-3 text-sm text-ink-soft">Vos taux n'ont pas pu être chargés.</p>
        <button type="button" class="mt-4" (click)="feeds.load()">Réessayer</button>
      } @else if (defaultRate(); as rate) {
        <section aria-labelledby="default-rate" class="mt-6">
          <h2 id="default-rate" class="field-label">Taux par défaut</h2>
          <p class="mt-2 text-3xl font-bold text-ink">{{ rate.label() }}</p>
        </section>
      }
    </mm-card>
  `
})
export class VatRatesScreen {
  private readonly catalogue = inject(CatalogueFacade);
  protected readonly feeds = Feeds.of(this.catalogue);
  protected readonly defaultRate = computed(() => {
    const rates = this.catalogue.vatRates();
    return rates && VatRate.fromBasisPoints(rates.usualVatBasisPoints);
  });

  constructor() {
    this.feeds.load();
  }
}
