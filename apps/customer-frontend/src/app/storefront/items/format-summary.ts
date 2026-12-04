import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormatViewModel } from '../storefront-view-model';

@Component({
  selector: 'app-format-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    <span class="flex items-baseline justify-between gap-3">
      <span [attr.id]="nameId()" class="text-lg font-bold text-ink">{{ format().name }}</span>
      @if (format().priceLabel; as priceLabel) {
        <span class="shrink-0 text-lg font-semibold text-ink">{{ priceLabel }}</span>
      }
    </span>
    @if (held(); as held) {
      <span class="block text-base text-ink-soft">{{ held }} dans votre panier</span>
    }
    @if (format().description; as description) {
      <span class="mt-1 block whitespace-pre-line text-base text-ink-soft">{{ description }}</span>
    }
  `,
})
export class FormatSummary {
  readonly format = input.required<FormatViewModel>();
  readonly nameId = input<string | null>(null);
  readonly held = input<number>();
}
