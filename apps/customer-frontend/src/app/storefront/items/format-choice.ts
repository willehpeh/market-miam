import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { FormatViewModel } from '../storefront-view-model';
import { FormatSummary } from './format-summary';

@Component({
  selector: 'app-format-choice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  imports: [FormatSummary],
  template: `
    <fieldset class="mt-5 border-t border-line pt-4" [attr.aria-describedby]="describedBy()">
      <legend class="field-label float-left">Formats</legend>
      <div class="clear-left pt-1">
        @for (format of formats(); track format.id) {
          @let id = 'item-sheet-format-' + $index;
          <label class="mt-2 flex items-start gap-3 rounded-card border border-line bg-surface p-3 has-checked:border-brand has-checked:bg-brand-soft" [class.cursor-pointer]="!format.soldOut">
            <input
              type="radio"
              name="item-sheet-format"
              class="mt-1 size-5 shrink-0 accent-brand"
              [attr.aria-labelledby]="id"
              [attr.aria-describedby]="format.soldOut ? id + '-sold-out' : null"
              [disabled]="format.soldOut"
              [checked]="chosen()?.id === format.id"
              (change)="chosen.set(format)"
            />
            <span class="min-w-0 flex-1">
              <app-format-summary
                [format]="format"
                [nameId]="id"
                [soldOutId]="id + '-sold-out'"
                [inBasket]="inBasket().get(format.id)"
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
  readonly inBasket = input<ReadonlyMap<string | undefined, number>>(new Map());
  readonly describedBy = input<string | null>(null);
  readonly chosen = model<FormatViewModel | null>(null);
}
