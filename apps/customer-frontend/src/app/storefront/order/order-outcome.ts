import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type OutcomeTone = 'good' | 'neutral' | 'sorry';

const MARKS: Record<OutcomeTone, string> = { good: '✓', neutral: 'i', sorry: '!' };

@Component({
  selector: 'app-order-outcome',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col items-center gap-3 rounded-card bg-surface px-5 py-6 text-center shadow-soft' },
  template: `
    <span
      aria-hidden="true"
      class="grid size-12 place-items-center rounded-full text-2xl font-bold"
      [class]="tone() === 'good' ? 'bg-success-soft text-success' : tone() === 'sorry' ? 'bg-warn-soft text-warn' : 'bg-line text-ink-soft'"
    >{{ mark() }}</span>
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

  protected mark(): string {
    return MARKS[this.tone()];
  }
}
