import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const MINUTES_OF_ALARM = 2;

const MINUTES_OF_WARNING = 5;

@Component({
  selector: 'mm-minutes-left',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'shrink-0 rounded-pill px-3 py-1 text-sm font-bold tabular-nums', '[class]': 'tone()' },
  template: `{{ minutes() }} min`,
})
export class MinutesLeft {
  readonly minutes = input.required<number>();

  protected readonly tone = computed(() => {
    if (this.minutes() <= MINUTES_OF_ALARM) {
      return 'bg-danger-soft text-danger';
    }
    return this.minutes() <= MINUTES_OF_WARNING ? 'bg-warn-soft text-warn' : 'bg-surface-sunk text-muted';
  });
}
