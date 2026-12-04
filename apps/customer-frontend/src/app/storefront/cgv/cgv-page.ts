import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { BackToStorefrontHeader } from '../layout/back-to-storefront-header';
import { StorefrontFacade } from '../storefront.facade';
import { TermsOfSale } from './terms-of-sale';

@Component({
  selector: 'app-cgv-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackToStorefrontHeader],
  template: `
    @if (storefront(); as storefront) {
      <app-back-to-storefront-header [name]="storefront.name" />
    }
    <div class="max-w-2xl px-5 py-6 text-ink-soft lg:px-8 lg:py-10">
      @if (terms(); as terms) {
        <article class="space-y-3">
          @for (block of terms.blocks(); track $index) {
            @switch (block.kind) {
              @case ('title') {
                <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">{{ block.text }}</h1>
              }
              @case ('version') {
                <p class="text-sm italic">{{ block.text }}</p>
              }
              @case ('heading') {
                <h2 class="pt-3 font-bold text-ink">{{ block.text }}</h2>
              }
              @case ('box') {
                <div class="space-y-3 rounded-card border-2 border-ink p-4 text-sm">
                  @for (paragraph of block.paragraphs; track $index) {
                    <p>{{ paragraph }}</p>
                  }
                </div>
              }
              @default {
                <p>{{ block.text }}</p>
              }
            }
          }
        </article>
      } @else {
        <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Conditions générales de vente</h1>
      }
    </div>
  `,
})
export class CgvPage {
  protected readonly storefront = inject(StorefrontFacade).published;
  protected readonly terms = computed(() => {
    const storefront = this.storefront();
    return storefront && TermsOfSale.of(storefront);
  });
}
