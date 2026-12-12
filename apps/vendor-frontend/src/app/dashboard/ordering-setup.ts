import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Card } from '../core/card';
import { StorefrontAddress } from '../storefront/storefront-address';

@Component({
  selector: 'mm-ordering-setup',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Card],
  host: { class: 'contents' },
  template: `
    <mm-card>
      <p class="text-sm text-muted">
        1 · Vitrine publiée
        @if (address(); as url) {
          · <span class="font-bold text-ink">{{ url.label() }}</span>
        }
      </p>
      <div class="mt-4 flex items-start justify-between gap-4">
        <h2 class="text-2xl font-bold tracking-tight text-ink">2 · Préparer la prise de commande</h2>
        <p aria-hidden="true" class="shrink-0 text-3xl font-bold text-brand">
          {{ doneCount() }}<span class="text-lg font-normal text-muted">/{{ stepCount() }}</span>
        </p>
      </div>
      <div
        class="mt-4 h-1.5 overflow-hidden rounded-pill bg-surface-sunk"
        role="progressbar"
        aria-label="Étapes terminées"
        aria-valuemin="0"
        [attr.aria-valuemax]="stepCount()"
        [attr.aria-valuenow]="doneCount()"
      >
        <div class="h-full rounded-pill bg-brand transition-all" [style.width.%]="doneCount() / stepCount() * 100"></div>
      </div>
      <ul class="mt-2 divide-y divide-line">
        <li>
          <a routerLink="/dashboard/stripe" class="flex items-center gap-4 py-5 no-underline">
            <span aria-hidden="true"
                  class="grid size-9 shrink-0 place-items-center rounded-field bg-brand text-sm font-bold text-white">1</span>
            <p class="flex-1 text-lg font-bold text-ink">Connecter Stripe</p>
            <span aria-hidden="true" class="text-2xl leading-none text-muted">›</span>
          </a>
        </li>
        @if (chargesVat()) {
          <li>
            <a routerLink="/dashboard/vat-rates" class="flex items-center gap-4 py-5 no-underline">
              @if (vatRatesSet()) {
                <span aria-hidden="true"
                      class="grid size-9 shrink-0 place-items-center rounded-field border border-brand text-brand">✓</span>
              } @else {
                <span aria-hidden="true"
                      class="grid size-9 shrink-0 place-items-center rounded-field bg-brand text-sm font-bold text-white">1</span>
              }
              <p class="flex-1 text-lg font-bold text-ink">Vos taux de TVA</p>
              <span aria-hidden="true" class="text-2xl leading-none text-muted">›</span>
            </a>
          </li>
        }
      </ul>
    </mm-card>
  `
})
export class OrderingSetup {
  readonly address = input.required<StorefrontAddress | null>();
  readonly chargesVat = input.required<boolean>();
  readonly vatRatesSet = input.required<boolean>();

  readonly stepCount = computed(() => this.chargesVat() ? 2 : 1);
  readonly doneCount = computed(() => this.vatRatesSet() ? 1 : 0);
}
