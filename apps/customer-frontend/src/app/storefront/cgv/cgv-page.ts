import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { BackToStorefrontHeader } from '../layout/back-to-storefront-header';
import { StorefrontFacade } from '../storefront.facade';

@Component({
  selector: 'app-cgv-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackToStorefrontHeader],
  template: `
    @if (storefront(); as storefront) {
      <app-back-to-storefront-header [name]="storefront.name" />
    }
    <div class="max-w-2xl px-5 py-6 lg:px-8 lg:py-10">
      <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Conditions générales de vente</h1>
    </div>
  `,
})
export class CgvPage {
  protected readonly storefront = inject(StorefrontFacade).published;
}
