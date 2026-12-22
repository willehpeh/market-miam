import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PaymentAccountFacade } from './payment-account.facade';
import { OpenStripe } from './open-stripe';

@Component({
  selector: 'mm-payments-blocked',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OpenStripe],
  host: { role: 'alert', class: 'mx-auto mb-3 block max-w-(--live-width,56rem) px-4' },
  template: `
    <div class="flex flex-col gap-1 rounded-card border border-danger bg-danger-soft px-4 py-3">
      <p class="font-bold text-ink">Les paiements sont bloqués sur votre compte Stripe.</p>
      <p class="text-sm text-ink">Vous ne recevez plus de commandes. Celles déjà payées sont à remettre comme d’habitude.</p>
      <mm-open-stripe class="mt-2" [opening]="paymentAccount.openingStripe()" [failed]="paymentAccount.openingFailed()" (open)="paymentAccount.openStripe()" />
    </div>
  `,
})
export class PaymentsBlocked {
  protected readonly paymentAccount = inject(PaymentAccountFacade);
}
