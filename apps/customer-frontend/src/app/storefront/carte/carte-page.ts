import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { BackToStorefrontHeader } from '../layout/back-to-storefront-header';
import { StorefrontFacade } from '../storefront.facade';
import { ItemRow } from '../items/item-row';
import { ItemSheet } from '../items/item-sheet';
import { StorefrontFooter } from '../layout/storefront-footer';

@Component({
  selector: 'app-carte-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackToStorefrontHeader, ItemRow, ItemSheet, StorefrontFooter],
  template: `
    @if (storefront(); as storefront) {
      <app-back-to-storefront-header [name]="storefront.name" />

      <div class="px-5 py-6 lg:px-8 lg:py-10">
        <h1 id="carte-title" class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Notre carte</h1>
        @if (priced()) {
          <!-- ADR 0054: a market can charge differently from the carte, so its figure is
               a guide and the market's list governs. Required wording, not decoration. -->
          <p class="mt-2 text-sm text-ink-soft">
            Prix indicatifs : seuls les prix affichés au marché font foi.
            @if (storefront.vatExempt) {
              TVA non applicable, art. 293 B du CGI.
            }
          </p>
        }
        <ul aria-labelledby="carte-title" class="mt-6 rounded-card bg-surface px-5 shadow-soft lg:grid lg:grid-cols-2 lg:gap-x-10">
          @for (item of storefront.items; track item.itemId) {
            <li class="border-b border-line"><app-item-row [item]="item" (chosen)="sheet.open($event)" /></li>
          }
        </ul>
      </div>

      <app-item-sheet #sheet [items]="storefront.items" />

      <app-storefront-footer [name]="storefront.name" [phone]="storefront.phone" [mentionsLegales]="!!storefront.editeur" />

    }
  `,
})
export class CartePage {
  protected readonly storefront = inject(StorefrontFacade).published;
  protected readonly priced = computed(() => !!this.storefront()?.items.some((item) => item.price.label()));

}
