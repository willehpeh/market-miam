import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Spinner } from '../core/spinner';
import { StripeUnreachable } from './stripe-unreachable';

@Component({
  selector: 'mm-open-stripe',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Spinner, StripeUnreachable],
  host: { class: 'block' },
  template: `
    @if (failed()) {
      <mm-stripe-unreachable (retry)="open.emit()" />
    } @else if (opening()) {
      <mm-spinner label="Ouverture de Stripe…" />
    } @else {
      <button type="button" (click)="open.emit()">Ouvrir mon Stripe</button>
    }
  `,
})
export class OpenStripe {
  readonly opening = input.required<boolean>();
  readonly failed = input.required<boolean>();
  readonly open = output();
}
