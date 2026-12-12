import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'mm-step-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    @if (done()) {
      <span aria-hidden="true"
            class="grid size-9 shrink-0 place-items-center rounded-field bg-brand text-white">✓</span>
    } @else {
      <span aria-hidden="true"
            class="grid size-9 shrink-0 place-items-center rounded-field border border-brand text-sm font-bold text-brand">{{ number() }}</span>
    }
  `
})
export class StepBadge {
  readonly done = input.required<boolean>();
  readonly number = input.required<number>();
}
