import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MarketViewModel } from '../storefront-view-model';

@Component({
  selector: 'app-market-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @let day = market();
    <details class="group">
      <summary class="flex cursor-pointer list-none items-center justify-between gap-3 py-3 [&::-webkit-details-marker]:hidden">
        <span class="min-w-0">
          <span class="flex flex-wrap items-baseline gap-x-2">
            <span class="font-bold first-letter:uppercase" [class.text-ink]="!day.cancelled" [class.text-neutral-500]="day.cancelled" [class.line-through]="day.cancelled">
              {{ day.fullDate }} · {{ day.marketName }}
            </span>
            @if (day.cancelled) {
              <span class="kicker rounded-pill bg-line-strong px-2 py-0.5 normal-case text-neutral-500">Annulé</span>
            }
          </span>
          <span class="block text-sm text-ink-soft">{{ day.hours }}@if (day.hours && day.address) { · }{{ day.address }}</span>
        </span>
        <i class="fa-solid fa-chevron-down shrink-0 text-line-strong transition-transform group-open:rotate-180" aria-hidden="true"></i>
      </summary>
      @if (day.items.length) {
        <ul class="pb-3">
          @for (item of day.items; track item.itemId) {
            <li class="flex justify-between gap-3 py-0.5 text-sm">
              <span class="min-w-0 break-words text-ink">{{ item.name }}</span>
              @if (item.price.label(); as label) {
                <span class="shrink-0 tabular-nums text-ink-soft">{{ label }}</span>
              }
            </li>
          }
        </ul>
      } @else {
        <p class="pb-3 text-sm text-ink-soft">Le menu de ce marché n’est pas encore annoncé.</p>
      }
    </details>
  `,
})
export class MarketRow {
  readonly market = input.required<MarketViewModel>();
}
