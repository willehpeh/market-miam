import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ListedOrder } from './listed-order';
import { HandOverConfirmation } from './hand-over-confirmation';

@Component({
  selector: 'mm-order-ticket',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HandOverConfirmation],
  host: {
    role: 'article',
    class: 'block overflow-hidden rounded-2xl border-l-8 bg-surface shadow-soft',
    '[class]': "order().isPaid() ? 'border-l-success' : 'border-l-line-strong'",
  },
  template: `
    <div class="flex items-start justify-between gap-3 px-5 pt-4">
      <h3 class="text-3xl leading-9 font-bold text-ink">
        n° {{ order().number() }}
        @if (order().customerName(); as name) {
          <span class="ml-1 text-xl font-normal">{{ name }}</span>
        }
      </h3>
      @if (order().isPaid()) {
        <span class="rounded-pill bg-success-soft px-3 py-1 text-sm font-bold text-success">Payée</span>
      } @else {
        <span class="rounded-pill bg-surface-sunk px-3 py-1 text-sm font-bold text-muted">Paiement…</span>
      }
    </div>
    <ul class="px-5 pt-2 pb-4 text-2xl leading-10 text-ink">
      @for (line of order().lines(); track $index) {
        <li class="flex gap-3"><b class="w-12 shrink-0 text-brand">{{ line.quantity }} ×</b> <span>{{ line.name }}</span></li>
      }
    </ul>
    @if (order().unsent()) {
      <p role="alert" class="px-5 pb-3 text-sm text-danger">La remise n’a pas pu être enregistrée. Réessayez.</p>
    }
    <div class="flex items-center gap-3 border-t border-line px-5 py-3">
      @if (order().isPaid()) {
        <button type="button" class="min-h-11 bg-transparent p-0 font-bold text-ink-soft underline underline-offset-2" (click)="confirmation.ask()">Remis sans code</button>
        <mm-hand-over-confirmation #confirmation [marketId]="marketId()" [order]="order()" />
      }
      <button type="button" class="quiet ml-auto px-5" (click)="ready.emit()">Prête</button>
    </div>
  `,
})
export class OrderTicket {
  readonly marketId = input.required<string>();
  readonly order = input.required<ListedOrder>();
  readonly ready = output();
}
