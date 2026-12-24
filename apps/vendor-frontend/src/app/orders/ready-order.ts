import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { ListedOrder } from './listed-order';
import { HandOverConfirmation } from './hand-over-confirmation';
import { PaymentPill } from './payment-pill';
import { ReadyOrders } from './ready-orders';

@Component({
  selector: 'mm-ready-order',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HandOverConfirmation, PaymentPill],
  host: {
    role: 'article',
    class: '@container block rounded-2xl border-2 border-success bg-surface px-4 py-2',
  },
  template: `
    <div class="flex flex-wrap items-center gap-x-4 @2xl:flex-nowrap">
      <span class="hidden shrink-0 rounded-pill bg-success px-3 py-1 text-sm font-bold text-white @2xl:block">Prête ✓</span>
      <h3 class="min-w-0 grow truncate text-xl font-bold text-ink @2xl:max-w-1/3 @2xl:shrink-0 @2xl:grow-0">
        n° {{ order().number() }}
        @if (order().customerName(); as name) {
          · {{ name }}
        }
      </h3>
      <mm-payment-pill class="@2xl:order-1" [order]="order()" />
      <p class="w-full truncate text-ink-soft @2xl:w-auto @2xl:min-w-0 @2xl:grow">
        @for (line of order().lines(); track $index) {
          {{ line.quantity }} × {{ line.name }}{{ $last ? '' : ' · ' }}
        }
      </p>
      <div class="flex w-full items-center gap-4 @2xl:order-2 @2xl:w-auto @2xl:shrink-0">
        @if (order().isPaid()) {
          <button type="button" class="min-h-11 bg-transparent p-0 text-base font-bold whitespace-nowrap text-ink-soft underline underline-offset-2 shadow-none hover:bg-transparent hover:text-ink" (click)="confirmation.ask()">Remis sans code</button>
          <mm-hand-over-confirmation #confirmation class="contents" [marketId]="marketId()" [order]="order()" />
        }
        <button type="button" class="ml-auto min-h-11 bg-transparent p-0 text-base font-bold text-ink-soft underline underline-offset-2 shadow-none hover:bg-transparent hover:text-ink" (click)="ready.takeBack(order())">Annuler</button>
      </div>
    </div>
    @if (order().failedToSend()) {
      <p role="alert" class="pb-1 text-sm text-danger">La remise n’a pas pu être enregistrée. Réessayez.</p>
    }
  `,
})
export class ReadyOrder {
  protected readonly ready = inject(ReadyOrders);

  readonly marketId = input.required<string>();
  readonly order = input.required<ListedOrder>();
}
