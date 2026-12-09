import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { Card } from '../core/card';
import { Spinner } from '../core/spinner';
import { Feeds } from '../core/feeds';
import { CatalogueFacade } from '../catalogue/catalogue.facade';
import { VatRatePlan } from './vat-rate-plan';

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
      } @else {
        <section aria-labelledby="default-rate" class="mt-6">
          <h2 id="default-rate" class="field-label">Taux par défaut</h2>
          <p class="mt-2 text-3xl font-bold text-ink">{{ defaultRate().label() }}</p>
        </section>
        <section aria-labelledby="other-rates" class="mt-6">
          <h2 id="other-rates" class="field-label">Autres taux</h2>
          @for (group of groups(); track group.rate.basisPoints()) {
            <section [attr.aria-labelledby]="'rate-' + group.rate.basisPoints()" class="mt-4">
              <h3 [id]="'rate-' + group.rate.basisPoints()" class="text-xl font-bold text-ink">{{ group.rate.label() }}</h3>
              <ul class="mt-2 divide-y divide-line border-y border-line">
                @for (dish of group.dishes; track dish.itemId()) {
                  <li class="py-3 font-bold text-ink">{{ dish.name() }}</li>
                }
              </ul>
            </section>
          }
        </section>
      }
    </mm-card>
  `
})
export class VatRatesScreen {
  private readonly catalogue = inject(CatalogueFacade);
  protected readonly feeds = Feeds.of(this.catalogue);
  protected readonly plan = linkedSignal(() => VatRatePlan.of(this.catalogue.vatRates()));
  protected readonly defaultRate = computed(() => this.plan().defaultRate());
  protected readonly groups = computed(() => this.plan().groups(this.catalogue.items()));

  constructor() {
    this.feeds.load();
  }
}
