import { ChangeDetectionStrategy, Component, output } from '@angular/core';

@Component({
  selector: 'mm-stripe-unreachable',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <p role="alert" class="mt-3 text-sm text-danger">La connexion à Stripe n’a pas abouti. Vérifiez votre connexion, puis réessayez.</p>
    <button type="button" class="mt-6" (click)="retry.emit()">Réessayer</button>
  `,
})
export class StripeUnreachable {
  readonly retry = output();
}
