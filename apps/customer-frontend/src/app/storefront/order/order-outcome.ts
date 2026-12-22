import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type OutcomeTone = 'good' | 'neutral' | 'sorry';

const MARKS: Record<OutcomeTone, { sign: string; look: string }> = {
  good: { sign: '✓', look: 'bg-success-soft text-success' },
  neutral: { sign: 'i', look: 'bg-line text-ink-soft' },
  sorry: { sign: '!', look: 'bg-warn-soft text-warn' },
};

@Component({
  selector: 'app-order-outcome',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col items-center gap-3 rounded-card bg-surface px-5 py-6 text-center shadow-soft' },
  template: `
    <span
      aria-hidden="true"
      class="grid size-12 place-items-center rounded-full text-2xl font-bold"
      [class]="mark().look"
    >{{ mark().sign }}</span>
    <h1 class="text-2xl font-bold tracking-tight text-ink lg:text-3xl" [attr.aria-describedby]="money() ? 'order-money' : null">{{ heading() }}</h1>
    <ng-content />
    @if (money(); as money) {
      <p id="order-money" class="rounded-full bg-canvas px-4 py-2 text-sm font-semibold text-ink">{{ money }}</p>
    }
  `,
})
export class OrderOutcome {
  readonly tone = input.required<OutcomeTone>();
  readonly heading = input.required<string>();
  readonly money = input<string>();

  protected readonly mark = computed(() => MARKS[this.tone()]);
}
