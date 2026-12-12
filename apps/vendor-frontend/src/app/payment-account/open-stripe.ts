import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Spinner } from '../core/spinner';

@Component({
  selector: 'mm-open-stripe',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Spinner],
  host: { class: 'block' },
  template: `
    @if (opening()) {
      <mm-spinner label="Ouverture de Stripe…" />
    } @else {
      <button type="button" (click)="open.emit()">Ouvrir mon Stripe</button>
    }
  `,
})
export class OpenStripe {
  readonly opening = input.required<boolean>();
  readonly open = output();
}
