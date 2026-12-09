import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { Card } from '../core/card';
import { Spinner } from '../core/spinner';
import { Feeds } from '../core/feeds';
import { CatalogueFacade } from '../catalogue/catalogue.facade';
import { VatRatePlan } from './vat-rate-plan';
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
      } @else {
        <section aria-labelledby="default-rate" class="mt-6">
          <h2 id="default-rate" class="field-label">Taux par défaut</h2>
          <div class="mt-2 flex items-center justify-between gap-3">
            <p class="text-3xl font-bold text-ink">{{ defaultRate().label() }}</p>
            <button type="button" class="min-h-11 bg-transparent px-1 font-bold text-brand shadow-none hover:bg-transparent active:bg-transparent" aria-label="Modifier le taux par défaut" (click)="openDefaultSheet()">Modifier</button>
          </div>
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
          <button type="button" class="mx-auto mt-4 flex min-h-11 bg-transparent px-4 font-bold text-brand shadow-none hover:bg-transparent active:bg-transparent"
                  (click)="openSheet.set('new-rate')">Ajouter un autre taux</button>
        </section>
      }
    </mm-card>

    @if (openSheet() === 'new-rate') {
      <div class="sheet">
        <section role="dialog" aria-modal="true" aria-labelledby="new-rate-sheet">
          <h2 id="new-rate-sheet">Un autre taux</h2>
          <div class="flex flex-col gap-2">
            @for (rate of unusedRates(); track rate.basisPoints()) {
              <label class="choice">
                <input type="radio" name="new-rate" />
                {{ rate.label() }}
              </label>
            }
          </div>
        </section>
      </div>
    }

    @if (openSheet() === 'default') {
      <div class="sheet">
        <section role="dialog" aria-modal="true" aria-labelledby="default-sheet">
          <h2 id="default-sheet">Taux par défaut</h2>
          <div class="grid grid-cols-3 gap-2">
            @for (rate of offeredRates; track rate.basisPoints()) {
              <label class="choice">
                <input type="radio" name="default-rate" [checked]="rate.basisPoints() === chosen().basisPoints()" (change)="chosen.set(rate)" />
                {{ rate.label() }}
              </label>
            }
          </div>
          @if (plan().hasGroupAt(chosen())) {
            <p role="note" class="rounded-card bg-surface-sunk p-3 text-sm text-ink-soft">
              Vos plats à {{ chosen().label() }} rejoindront le taux par défaut.
            </p>
          }
          <div class="mt-2 grid grid-cols-2 gap-2">
            <button type="button" class="quiet" (click)="openSheet.set(null)">Annuler</button>
            <button type="button" (click)="confirmDefault()">Valider</button>
          </div>
        </section>
      </div>
    }
  `
})
export class VatRatesScreen {
  private readonly catalogue = inject(CatalogueFacade);
  protected readonly feeds = Feeds.of(this.catalogue);
  protected readonly plan = linkedSignal(() => VatRatePlan.of(this.catalogue.vatRates()));
  protected readonly defaultRate = computed(() => this.plan().defaultRate());
  protected readonly groups = computed(() => this.plan().groups(this.catalogue.items()));
  protected readonly unusedRates = computed(() => this.offeredRates.filter(rate => !this.plan().uses(rate)));

  protected readonly offeredRates = [550, 1000, 2000].map(points => VatRate.fromBasisPoints(points));
  protected readonly openSheet = signal<'default' | 'new-rate' | null>(null);
  protected readonly chosen = signal(VatRate.fromBasisPoints(550));

  constructor() {
    this.feeds.load();
  }

  protected openDefaultSheet(): void {
    this.chosen.set(this.defaultRate());
    this.openSheet.set('default');
  }

  protected confirmDefault(): void {
    this.plan.update(plan => plan.withDefault(this.chosen()));
    this.openSheet.set(null);
  }
}
