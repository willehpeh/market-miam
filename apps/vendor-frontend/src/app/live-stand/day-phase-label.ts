import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DayPhase } from '../market-days/market-day';

@Component({
  selector: 'mm-day-phase-label',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let shown = phase();
    @switch (shown.kind) {
      @case ('opensAt') { · ouvre à {{ shown.time }} }
      @case ('live') { · en direct }
      @case ('ended') { · terminé }
    }
  `,
})
export class DayPhaseLabel {
  readonly phase = input.required<DayPhase>();
}
