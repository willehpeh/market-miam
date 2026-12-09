import { ChangeDetectionStrategy, Component, input } from '@angular/core';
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
      <h2 class="mt-4 text-2xl font-bold tracking-tight text-ink">2 · Préparer la prise de commande</h2>
      <ul class="mt-2 divide-y divide-line">
        <li>
          <a routerLink="/dashboard/vat-rates" class="flex items-center gap-4 py-5 no-underline">
            <span aria-hidden="true"
                  class="grid size-9 shrink-0 place-items-center rounded-field bg-brand text-sm font-bold text-white">1</span>
            <p class="flex-1 text-lg font-bold text-ink">Vos taux de TVA</p>
            <span aria-hidden="true" class="text-2xl leading-none text-muted">›</span>
          </a>
        </li>
      </ul>
    </mm-card>
  `
})
export class OrderingSetup {
  readonly address = input.required<StorefrontAddress | null>();
}
