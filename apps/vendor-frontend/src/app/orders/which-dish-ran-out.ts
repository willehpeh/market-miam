import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MarketDayFacade } from '../market-days/market-day.facade';
import { ListedOrder, ListedOrderLineView } from './listed-order';
import { OrdersFacade } from './orders.facade';

type LineOfADish = ListedOrderLineView & { dishId: string };

@Component({
  selector: 'mm-which-dish-ran-out',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-2' },
  template: `
    <p id="ran-out-question" class="text-base font-bold text-ink">Quel plat est épuisé ?</p>
    <div role="group" aria-labelledby="ran-out-question" class="flex flex-col gap-2">
      @for (line of dishes(); track $index) {
        @let refused = waitingFor(line);
        <button type="button" class="quiet flex-col items-start text-left text-base" [attr.aria-describedby]="describing($index)" (click)="markSoldOut(line)">
          <span>{{ line.name }}</span>
          <span [id]="describing($index)" class="text-sm font-normal text-ink-soft">Refuse {{ refused }} {{ refused > 1 ? 'commandes' : 'commande' }} en attente</span>
        </button>
      }
    </div>
    <button type="button" class="mx-auto min-h-11 bg-transparent px-4 text-base font-normal text-ink-soft shadow-none hover:bg-surface-sunk" (click)="closed.emit()">Annuler</button>
  `,
})
export class WhichDishRanOut {
  private readonly marketDays = inject(MarketDayFacade);
  private readonly orders = inject(OrdersFacade);

  readonly marketId = input.required<string>();
  readonly order = input.required<ListedOrder>();
  readonly closed = output();

  protected readonly dishes = computed(() => this.order().lines().filter((line): line is LineOfADish => line.dishId !== undefined));

  private readonly waiting = computed(() =>
    this.orders.today(this.marketId())().map((view) => new ListedOrder(view)).filter((order) => order.isToAnswer()),
  );

  protected waitingFor(line: LineOfADish): number {
    return this.waiting().filter((order) => order.asksFor(line)).length;
  }

  protected describing(index: number): string {
    return `ran-out-${this.order().orderId()}-${index}`;
  }

  protected markSoldOut({ dishId, variantId }: LineOfADish): void {
    const slot = this.marketDays.day();
    if (slot.status !== 'found') {
      return;
    }
    const { day } = slot;
    if (variantId === undefined) {
      this.marketDays.markSoldOut(day.marketId(), day.date(), dishId);
    } else {
      this.marketDays.markVariantSoldOut(day.marketId(), day.date(), dishId, variantId);
    }
    this.closed.emit();
  }
}
