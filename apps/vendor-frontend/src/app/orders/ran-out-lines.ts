import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RanOutSelection } from './ran-out-selection';

@Component({
  selector: 'mm-ran-out-lines',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul class="divide-y divide-line">
      @for (line of selection().lines; track $index) {
        @let ticked = selection().isTicked($index);
        <li>
          <button
            type="button"
            role="checkbox"
            class="flex w-full items-center justify-start gap-3 rounded-xl px-2 py-2 text-left font-normal text-ink shadow-none"
            [class]="ticked ? 'bg-brand-soft hover:bg-brand-soft' : 'bg-transparent hover:bg-transparent'"
            [style.font-size]="'inherit'"
            [attr.aria-checked]="ticked"
            [disabled]="line.dishId === undefined"
            (click)="selection().toggle($index)"
          >
            <span
              aria-hidden="true"
              class="grid size-8 shrink-0 place-items-center rounded-lg border-2 text-xl font-bold"
              [class]="ticked ? 'border-brand bg-brand text-white' : 'border-line bg-surface'"
            >{{ ticked ? '✓' : '' }}</span>
            <b class="w-12 shrink-0 text-brand">{{ line.quantity }} ×</b>
            <span>{{ line.name }}</span>
          </button>
        </li>
      }
    </ul>
  `,
})
export class RanOutLines {
  readonly selection = input.required<RanOutSelection>();
}
