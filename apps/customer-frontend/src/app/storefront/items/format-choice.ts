import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { FormatViewModel } from '../storefront-view-model';
import { FormatSummary } from './format-summary';

@Component({
  selector: 'app-format-choice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  imports: [FormatSummary],
  template: `
    <fieldset class="mt-5 border-t border-line pt-4">
      <legend class="field-label float-left">Formats</legend>
      <div class="clear-left pt-1">
        @for (format of formats(); track format.id) {
          <label class="flex items-start gap-3 border-t border-line py-3" [class.cursor-pointer]="!format.soldOut">
            <input
              type="radio"
              name="item-sheet-format"
              class="mt-1 size-5 shrink-0 accent-brand"
              [attr.aria-labelledby]="'item-sheet-format-' + $index"
              [attr.aria-describedby]="format.soldOut ? 'item-sheet-format-' + $index + '-sold-out' : null"
              [disabled]="format.soldOut"
              [checked]="chosen()?.id === format.id"
              (change)="chosen.set(format)"
            />
            <span class="min-w-0 flex-1">
              <app-format-summary
                [format]="format"
                [nameId]="'item-sheet-format-' + $index"
                [soldOutId]="'item-sheet-format-' + $index + '-sold-out'"
                [held]="held().get(format.id)"
              />
            </span>
          </label>
        }
      </div>
    </fieldset>
  `,
})
export class FormatChoice {
  readonly formats = input.required<FormatViewModel[]>();
  readonly held = input<ReadonlyMap<string | undefined, number>>(new Map());
  readonly chosen = model<FormatViewModel | null>(null);
}
