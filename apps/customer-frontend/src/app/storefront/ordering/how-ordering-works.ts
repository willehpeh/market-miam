import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-how-ordering-works',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  host: { class: 'block' },
  template: `
    <h3 id="how-ordering-works-title" class="text-sm font-bold text-ink">Comment ça marche</h3>
    <ol id="how-ordering-works" aria-labelledby="how-ordering-works-title" class="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink-soft marker:font-bold marker:text-brand">
      <li><em class="font-semibold not-italic text-ink">Commander et payer</em> vous conduit à la page de paiement sécurisée.</li>
      <li>En validant le paiement, vous vous engagez à payer si le marchand accepte. Votre carte n'est pas encore débitée.</li>
      <li>{{ stall() }} accepte ou refuse votre commande sous 15 minutes.</li>
      <li>S'il accepte, votre carte est débitée et vous recevez votre code de retrait.</li>
    </ol>
    <a routerLink="/comment-ca-marche" queryParamsHandling="preserve" class="mt-2 inline-block text-sm font-semibold text-brand underline">Comment ça marche, en détail</a>
  `,
})
export class HowOrderingWorks {
  readonly stall = input.required<string>();
}
