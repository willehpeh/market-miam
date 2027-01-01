import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { OrdersFacade } from './orders.facade';
import { OnlineOrdersPause } from './online-orders-pause';

@Component({
  selector: 'mm-orders-held',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mx-auto mb-3 block max-w-4xl px-4' },
  template: `
    <section aria-labelledby="orders-held" class="flex items-center gap-3 rounded-card border-2 border-ink bg-surface-sunk px-3 py-2">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true" class="shrink-0 text-ink">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
      <p id="orders-held" class="grow font-bold text-ink">
        @if (pause().until(); as until) {
          Commandes à partir de&nbsp;{{ until }}
        } @else {
          Ouverture manuelle
        }
      </p>
      @if (marketOpen()) {
        <button type="button" class="shrink-0 px-3 py-2 text-sm" (click)="openNow()">Ouvrir maintenant</button>
      } @else {
        <button type="button" class="quiet shrink-0 px-3 py-2 text-sm" (click)="modify.emit()">Modifier</button>
      }
    </section>
  `,
})
export class OrdersHeld {
  private readonly orders = inject(OrdersFacade);

  readonly marketId = input.required<string>();
  readonly marketOpen = input(false);
  readonly modify = output<void>();

  protected openNow(): void {
    this.orders.resumeOnlineOrders(this.marketId());
  }

  protected readonly pause = computed(() => new OnlineOrdersPause(this.orders.onlineOrdersPause(this.marketId())()));
}
