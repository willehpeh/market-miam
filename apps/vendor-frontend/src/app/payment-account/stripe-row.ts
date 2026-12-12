import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Spinner } from '../core/spinner';
import { StripeUnreachable } from './stripe-unreachable';

@Component({
  selector: 'mm-stripe-row',
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Spinner, StripeUnreachable],
  template: `
    <button
      type="button"
      class="w-full justify-start gap-4 rounded-none bg-transparent px-0 py-5 text-left text-base text-ink shadow-none hover:bg-transparent active:scale-100 active:bg-transparent"
      (click)="open.emit()"
    >
      <i class="fa-solid fa-credit-card w-5 shrink-0 text-center text-brand" aria-hidden="true"></i>
      <span class="flex-1 font-bold text-ink">Mon Stripe</span>
      <span class="grid size-6 shrink-0 place-items-center">
        @if (opening() && !failed()) {
          <mm-spinner label="Ouverture de Stripe…" [small]="true" />
        } @else {
          <i class="fa-solid fa-arrow-up-right-from-square text-muted" aria-hidden="true"></i>
        }
      </span>
    </button>
    @if (failed()) {
      <mm-stripe-unreachable class="pb-5" (retry)="open.emit()" />
    }
  `,
})
export class StripeRow {
  readonly opening = input.required<boolean>();
  readonly failed = input.required<boolean>();
  readonly open = output();
}
