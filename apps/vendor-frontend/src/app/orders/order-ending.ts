import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ListedOrder } from './listed-order';

@Component({
  selector: 'mm-order-ending',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (order().state()) {
      @case ('cancelled') {
        Annulée par le client@if (order().cancelledAt(); as cancelledAt) { à {{ cancelledAt }}}. Rien n’est débité.
      }
      @case ('withdrawn') {
        Retirée : votre compte ne prend plus de paiements. Rien n’est débité.
      }
      @case ('captured-by-hand') {
        Encaissée depuis Stripe sans avoir été acceptée : remboursée.
      }
      @case ('released') {
        Paiement annulé. Rien n’est débité.
      }
      @case ('unpaid') {
        Paiement refusé
      }
      @case ('expired') {
        Sans réponse à {{ order().answerBy() }} : refusée. Rien n’est débité.
      }
    }
  `,
})
export class OrderEnding {
  readonly order = input.required<ListedOrder>();
}
