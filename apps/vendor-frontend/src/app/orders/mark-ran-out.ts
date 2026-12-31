import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MarketDayFacade } from '../market-days/market-day.facade';
import { OrdersFacade } from './orders.facade';
import { RanOutSelection } from './ran-out-selection';
import { WaitingOrders } from './waiting-orders';

@Component({
  selector: 'mm-mark-ran-out',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-3' },
  template: `
    @let ticked = selection().count();
    @if (ticked) {
      @let refused = refusedOrders();
      <p role="status" class="text-base text-ink-soft">Refuse {{ refused }} {{ refused > 1 ? 'commandes' : 'commande' }} en attente, dont celle-ci.</p>
    } @else {
      <p class="text-base text-ink-soft">Touchez les plats épuisés.</p>
    }
    <button type="button" class="h-16 text-xl" [disabled]="!ticked" (click)="markSoldOut()">Marquer comme {{ ticked > 1 ? 'épuisés' : 'épuisé' }}</button>
    <button type="button" class="mx-auto min-h-11 bg-transparent px-4 text-base font-normal text-ink-soft shadow-none hover:bg-surface-sunk" (click)="closed.emit()">Annuler</button>
  `,
})
export class MarkRanOut {
  private readonly marketDays = inject(MarketDayFacade);
  private readonly orders = inject(OrdersFacade);

  readonly marketId = input.required<string>();
  readonly selection = input.required<RanOutSelection>();
  readonly closed = output();

  private readonly waiting = computed(() => new WaitingOrders(this.orders.today(this.marketId())()));
  protected readonly refusedOrders = computed(() => this.selection().refusedAmong(this.waiting()));

  protected markSoldOut(): void {
    const slot = this.marketDays.day();
    if (slot.status !== 'found') {
      return;
    }
    this.selection().markSoldOut(this.marketDays, slot.day);
    this.closed.emit();
  }
}
