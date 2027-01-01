import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { OrdersFacade } from './orders.facade';
import { OnlineOrdersPause } from './online-orders-pause';

@Component({
  selector: 'mm-orders-paused',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mx-auto mb-3 block max-w-4xl px-4' },
  template: `
    <section aria-labelledby="orders-paused" class="flex items-center gap-3 rounded-card border-2 border-ink bg-surface-sunk px-3 py-2">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true" class="shrink-0 text-ink">
        <path d="M9 5v14M15 5v14" />
      </svg>
      <p id="orders-paused" class="grow font-bold text-ink">
        @if (pause().lastsUntil(marketEndsAt())) {
          Fin des commandes pour aujourd’hui
        } @else if (pause().until(); as until) {
          Commandes en pause jusqu’à&nbsp;{{ until }}
        } @else {
          Commandes en pause
        }
      </p>
      <button type="button" class="shrink-0 px-3 py-2 text-sm" (click)="resume()">Reprendre</button>
    </section>
  `,
})
export class OrdersPaused {
  private readonly orders = inject(OrdersFacade);

  readonly marketId = input.required<string>();
  readonly marketEndsAt = input<string>();

  protected readonly pause = computed(() => new OnlineOrdersPause(this.orders.onlineOrdersPause(this.marketId())()));

  protected resume(): void {
    this.orders.resumeOnlineOrders(this.marketId());
  }
}
