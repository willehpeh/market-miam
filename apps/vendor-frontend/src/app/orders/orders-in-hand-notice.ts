import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { OrdersInHand } from './orders-in-hand';
import { OpenStripe } from '../payment-account/open-stripe';
import { PaymentAccountFacade } from '../payment-account/payment-account.facade';

@Component({
  selector: 'mm-orders-in-hand-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OpenStripe],
  host: { class: 'flex flex-col gap-2 text-sm text-ink-soft' },
  template: `
    <p><ng-content /> {{ whatToDo() }}.</p>
    @if (orders().toHandOver().length) {
      <p>Si vous ne pouvez pas remettre une commande, remboursez-la depuis votre Stripe.</p>
      <mm-open-stripe [opening]="paymentAccount.openingStripe()" [failed]="paymentAccount.openingFailed()" (open)="paymentAccount.openStripe()" />
    }
  `,
})
export class OrdersInHandNotice {
  protected readonly paymentAccount = inject(PaymentAccountFacade);

  readonly orders = input.required<OrdersInHand>();

  protected readonly whatToDo = computed(() => {
    const toAnswer = this.orders().toAnswer();
    const toHandOver = this.orders().toHandOver();
    return [
      ...(toAnswer.length ? [`répondez à ${named(toAnswer)}`] : []),
      ...(toHandOver.length ? [`remettez ${named(toHandOver)}`] : []),
    ].join(' et ');
  });
}

function named(numbers: number[]): string {
  const orders = numbers.map((number) => `la\u00a0n°\u00a0${number}`);
  return orders.length > 1 ? `${orders.slice(0, -1).join(', ')} et ${orders[orders.length - 1]}` : orders[0];
}
