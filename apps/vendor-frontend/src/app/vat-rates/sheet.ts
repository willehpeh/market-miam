import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'mm-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sheet' },
  template: `
    <section role="dialog" aria-modal="true" [attr.aria-label]="heading()">
      <h2>{{ heading() }}</h2>
      <ng-content />
      <div class="mt-2 grid grid-cols-2 gap-2">
        <button type="button" class="quiet" (click)="cancelled.emit()">Annuler</button>
        <button type="button" (click)="confirmed.emit()">{{ confirmLabel() }}</button>
      </div>
    </section>
  `
})
export class Sheet {
  readonly heading = input.required<string>();
  readonly confirmLabel = input('Valider');

  readonly cancelled = output<void>();
  readonly confirmed = output<void>();
}
