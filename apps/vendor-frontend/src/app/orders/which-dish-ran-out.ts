import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MarketDayFacade } from '../market-days/market-day.facade';
import { ListedOrder, ListedOrderLineView } from './listed-order';

type LineOfADish = ListedOrderLineView & { dishId: string };

@Component({
  selector: 'mm-which-dish-ran-out',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-2' },
  template: `
    <p id="ran-out-question" class="text-base font-bold text-ink">Quel plat est épuisé ?</p>
    <div role="group" aria-labelledby="ran-out-question" class="flex flex-col gap-2">
      @for (line of dishes(); track $index) {
        <button type="button" class="quiet justify-start text-left text-base" (click)="markSoldOut(line)">{{ line.name }}</button>
      }
    </div>
    <button type="button" class="mx-auto min-h-11 bg-transparent px-4 text-base font-normal text-ink-soft shadow-none hover:bg-surface-sunk" (click)="closed.emit()">Annuler</button>
  `,
})
export class WhichDishRanOut {
  private readonly marketDays = inject(MarketDayFacade);

  readonly order = input.required<ListedOrder>();
  readonly closed = output();

  protected readonly dishes = computed(() => this.order().lines().filter((line): line is LineOfADish => line.dishId !== undefined));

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
