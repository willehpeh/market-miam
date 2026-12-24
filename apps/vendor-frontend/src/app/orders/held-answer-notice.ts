import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { ListedOrder } from './listed-order';
import { OrdersFacade } from './orders.facade';

@Component({
  selector: 'mm-held-answer-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'undo mx-4 mb-4' },
  template: `
    <span>{{ order().holdsAnAccept() ? 'Acceptée' : 'Refusée' }}</span>
    <button type="button" class="quiet" (click)="orders.takeBack(order().orderId())">Annuler</button>
    <div class="drain running" aria-hidden="true"><span></span></div>
  `,
})
export class HeldAnswerNotice {
  protected readonly orders = inject(OrdersFacade);

  readonly order = input.required<ListedOrder>();
}
