import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { ListedOrder } from './listed-order';
import { OrdersFacade } from './orders.facade';

@Component({
  selector: 'mm-unsent-answer-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'undo mx-4 mb-4' },
  template: `
    <span>Acceptée</span>
    <button type="button" class="quiet text-base" (click)="orders.takeBack(order().orderId())">Annuler</button>
    <div class="drain running" aria-hidden="true"><span></span></div>
  `,
})
export class UnsentAnswerNotice {
  protected readonly orders = inject(OrdersFacade);

  readonly order = input.required<ListedOrder>();
}
