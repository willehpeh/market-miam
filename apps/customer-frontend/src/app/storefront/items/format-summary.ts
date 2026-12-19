import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormatViewModel } from '../storefront-view-model';

@Component({
  selector: 'app-format-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    <span class="flex items-baseline justify-between gap-3">
      <span [attr.id]="nameId()" class="text-lg font-bold" [class.text-ink]="!format().soldOut" [class.text-neutral-500]="format().soldOut">{{ format().name }}</span>
      @if (format().price; as price) {
        <span class="shrink-0 text-lg font-semibold" [class.text-ink]="!format().soldOut" [class.text-neutral-500]="format().soldOut">{{ price.label() }}</span>
      }
    </span>
    @if (format().soldOut) {
      <span [attr.id]="soldOutId()" class="kicker mt-1 inline-block rounded-pill bg-line-strong px-2 py-0.5 normal-case text-neutral-600">Épuisé</span>
    }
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
  readonly soldOutId = input<string | null>(null);
  readonly held = input<number>();
}
