import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ListedOrder } from './listed-order';

@Component({
  selector: 'mm-which-dish-ran-out',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-2' },
  template: `
    <p id="ran-out-question" class="text-base font-bold text-ink">Quel plat est épuisé ?</p>
    <div role="group" aria-labelledby="ran-out-question" class="flex flex-col gap-2">
      @for (line of dishes(); track $index) {
        <button type="button" class="quiet justify-start text-left text-base">{{ line.name }}</button>
      }
    </div>
    <button type="button" class="mx-auto min-h-11 bg-transparent px-4 text-base font-normal text-ink-soft shadow-none hover:bg-surface-sunk" (click)="cancelled.emit()">Annuler</button>
  `,
})
export class WhichDishRanOut {
  readonly order = input.required<ListedOrder>();
  readonly cancelled = output();

  protected readonly dishes = computed(() => this.order().lines().filter((line) => line.dishId !== undefined));
}
