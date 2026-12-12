import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PaymentAccountFacade } from './payment-account.facade';

@Component({
  selector: 'mm-stripe-unreachable',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <p role="alert" class="mt-3 text-sm text-danger">La connexion à Stripe n’a pas abouti. Vérifiez votre connexion, puis réessayez.</p>
    <button type="button" class="mt-6" (click)="paymentAccount.continueOnStripe()">Réessayer</button>
  `,
})
export class StripeUnreachable {
  protected readonly paymentAccount = inject(PaymentAccountFacade);
}
