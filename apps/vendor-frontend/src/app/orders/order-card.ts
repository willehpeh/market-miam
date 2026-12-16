import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ListedOrder } from './listed-order';

@Component({
  selector: 'mm-order-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'article',
    class: 'flex flex-col gap-2 rounded-card border px-4 py-3',
    '[class]': "order().closedUnanswered() ? 'border-dashed border-line-strong bg-surface-sunk' : 'border-line bg-surface'",
  },
  template: `
    <div class="flex items-start justify-between gap-3">
      <div>
        <h3 class="text-xl leading-7 text-ink">
          @if (order().customerName(); as name) {
            <span class="block">{{ name }}</span>
          }
          n° {{ order().number() }}
        </h3>
        <p class="text-sm text-muted">reçue à {{ order().receivedAt() }}</p>
      </div>
      <p class="text-xl leading-7 font-bold text-ink">{{ order().total().label() }}</p>
    </div>
    <ul>
      @for (line of order().lines(); track $index) {
        <li class="text-ink">{{ line.quantity }} × {{ line.name }}</li>
      }
    </ul>
    @if (order().isHeld()) {
      <div class="undo">
        <span>{{ order().holdsAnAccept() ? 'Acceptée' : 'Refusée' }}</span>
        <button type="button" class="quiet" (click)="takeBack.emit()">Annuler</button>
        <div class="drain running" aria-hidden="true"><span></span></div>
      </div>
    } @else if (order().closedUnanswered()) {
      <p class="text-ink">
        @if (order().wasCancelled()) {
          Annulée par le client. Rien n’est débité.
        } @else {
          Sans réponse : refusée. Rien n’est débité.
        }
      </p>
      <button type="button" class="quiet self-end" (click)="dismiss.emit()">J’ai compris</button>
    } @else if (order().awaitsAnswer()) {
      @if (order().answerUnsent()) {
        <p role="alert" class="text-sm text-danger">La réponse n’a pas pu être envoyée. Réessayez.</p>
      }
      <div class="grid grid-cols-[1fr_2fr] gap-2">
        <button type="button" class="quiet" (click)="refuse.emit()">Refuser</button>
        <button type="button" (click)="accept.emit()">Accepter</button>
      </div>
    }
  `,
})
export class OrderCard {
  readonly order = input.required<ListedOrder>();
  readonly accept = output();
  readonly refuse = output();
  readonly takeBack = output();
  readonly dismiss = output();
}
