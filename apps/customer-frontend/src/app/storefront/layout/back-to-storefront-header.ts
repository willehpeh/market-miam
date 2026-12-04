import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-back-to-storefront-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  imports: [RouterLink],
  template: `
    <!-- The link names the vendor rather than saying "retour": most visitors will
         arrive here from a search result, with nothing to go back to. -->
    <header class="flex items-center gap-3 bg-surface px-5 py-4 lg:px-8">
      <a routerLink="/" queryParamsHandling="preserve" class="flex min-w-0 items-center gap-2 font-bold text-brand">
        <i class="fa-solid fa-chevron-left fa-width-auto" aria-hidden="true"></i>
        <span class="truncate">{{ name() }}</span>
      </a>
      <img src="logo-transparent.png" alt="Market Miam" class="ml-auto h-6 w-auto" />
    </header>
  `,
})
export class BackToStorefrontHeader {
  readonly name = input.required<string>();
}
