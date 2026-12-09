import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { Card } from '../core/card';
import { Spinner } from '../core/spinner';
import { Feeds } from '../core/feeds';
import { CatalogueFacade } from '../catalogue/catalogue.facade';
import { VatRatePlan } from './vat-rate-plan';
import { VatRate } from './vat-rate';
import { RatePick } from './rate-pick';
import { RatePicker } from './rate-picker';

@Component({
  selector: 'mm-vat-rates-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card, Spinner, RatePicker],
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
        <p class="mt-3 text-ink">Tous vos plats sont à votre taux par défaut, sauf ceux que vous placez à un autre taux ci-dessous.</p>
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
              <div class="flex items-center justify-between gap-2 py-2">
                <h3 [id]="'rate-' + group.rate.basisPoints()" class="text-xl font-bold text-ink">{{ group.rate.label() }}</h3>
                <button type="button" class="min-h-11 bg-transparent px-1 font-bold text-brand shadow-none hover:bg-transparent active:bg-transparent"
                        [attr.aria-label]="'Gérer les plats à ' + group.rate.label()" (click)="chooseDishesAt(group.rate)">Gérer</button>
              </div>
              <ul class="mt-2 divide-y divide-line border-y border-line">
                @for (dish of group.dishes; track dish.itemId()) {
                  <li class="py-3 font-bold text-ink">{{ dish.name() }}</li>
                }
              </ul>
            </section>
          }
          <button type="button" class="mx-auto mt-4 flex min-h-11 bg-transparent px-4 font-bold text-brand shadow-none hover:bg-transparent active:bg-transparent"
                  (click)="openNewRateSheet()">Ajouter un autre taux</button>
        </section>
        <button type="button" class="mt-8 w-full min-h-14 text-lg" (click)="save()">Enregistrer</button>
      }
    </mm-card>

    @if (openSheet() === 'new-rate') {
      <div class="sheet">
        <section role="dialog" aria-modal="true" aria-labelledby="new-rate-sheet">
          <h2 id="new-rate-sheet">Un autre taux</h2>
          <mm-rate-picker name="new-rate" [rates]="unusedRates()" [pick]="pick" />
          <div class="mt-2 grid grid-cols-2 gap-2">
            <button type="button" class="quiet" (click)="openSheet.set(null)">Annuler</button>
            <button type="button" (click)="chooseDishesForNewRate()">Choisir les plats</button>
          </div>
        </section>
      </div>
    }

    @if (openSheet() === 'dishes') {
      <div class="sheet">
        <section role="dialog" aria-modal="true" aria-labelledby="dishes-sheet">
          <h2 id="dishes-sheet">Plats à {{ groupRate().label() }}</h2>
          <div class="flex flex-col gap-2">
            @for (dish of dishes(); track dish.itemId()) {
              <label class="choice">
                <input type="checkbox" [checked]="ticked().includes(dish.itemId())" (change)="toggle(dish.itemId())" />
                {{ dish.name() }}
                @if (plan().ownRateOf(dish.itemId()); as rate) {
                  @if (rate.basisPoints() !== groupRate().basisPoints()) {
                    <span class="ml-auto text-sm text-muted">à {{ rate.label() }}</span>
                  }
                }
              </label>
            }
          </div>
          <div class="mt-2 grid grid-cols-2 gap-2">
            <button type="button" class="quiet" (click)="openSheet.set(null)">Annuler</button>
            <button type="button" (click)="confirmDishes()">Valider</button>
          </div>
        </section>
      </div>
    }

    @if (openSheet() === 'default') {
      <div class="sheet">
        <section role="dialog" aria-modal="true" aria-labelledby="default-sheet">
          <h2 id="default-sheet">Taux par défaut</h2>
          <mm-rate-picker name="default-rate" [rates]="offeredRates" [pick]="pick" />
          @if (!pick.other() && plan().hasGroupAt(pick.chosen())) {
            <p role="note" class="rounded-card bg-surface-sunk p-3 text-sm text-ink-soft">
              Vos plats à {{ pick.chosen().label() }} rejoindront le taux par défaut.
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
  protected readonly openSheet = signal<'default' | 'new-rate' | 'dishes' | null>(null);
  protected readonly dishes = this.catalogue.items;
  protected readonly ticked = signal<string[]>([]);
  protected readonly pick = new RatePick();
  protected readonly groupRate = signal(VatRate.fromBasisPoints(550));

  constructor() {
    this.feeds.load();
  }

  protected save(): void {
    this.catalogue.setVatRates(this.plan().value());
  }

  protected openDefaultSheet(): void {
    this.pick.startAt(this.defaultRate());
    this.openSheet.set('default');
  }

  protected confirmDefault(): void {
    const rate = this.pick.rate();
    if (rate) {
      this.plan.update(plan => plan.withDefault(rate));
      this.openSheet.set(null);
    }
  }

  protected openNewRateSheet(): void {
    this.pick.startAt(this.unusedRates()[0]);
    this.openSheet.set('new-rate');
  }

  protected chooseDishesForNewRate(): void {
    const rate = this.pick.rateNotIn(rate => this.plan().uses(rate));
    if (rate) {
      this.chooseDishesAt(rate);
    }
  }

  protected chooseDishesAt(rate: VatRate): void {
    this.groupRate.set(rate);
    this.ticked.set(this.plan().dishesAt(rate));
    this.openSheet.set('dishes');
  }

  protected toggle(itemId: string): void {
    this.ticked.update(ticked => ticked.includes(itemId) ? ticked.filter(id => id !== itemId) : [...ticked, itemId]);
  }

  protected confirmDishes(): void {
    this.plan.update(plan => plan.withDishesAt(this.groupRate(), this.ticked()));
    this.openSheet.set(null);
  }
}
