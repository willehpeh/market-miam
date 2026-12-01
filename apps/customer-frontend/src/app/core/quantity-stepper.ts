import { ChangeDetectionStrategy, Component, computed, model } from '@angular/core';

const FEWEST = 1;
let steppers = 0;

@Component({
  selector: 'app-quantity-stepper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex items-center gap-3' },
  template: `
    <span class="inline-flex items-center rounded-card border-2 border-ink">
      <button
        type="button"
        aria-label="Diminuer la quantité"
        class="size-10 rounded-none bg-transparent p-0 text-2xl font-normal text-ink shadow-none hover:bg-surface-sunk active:bg-surface-sunk aria-disabled:cursor-default aria-disabled:opacity-50"
        [aria-disabled]="atFewest()"
        (click)="decrease()"
      >
        −
      </button>
      <output [id]="id" class="min-w-10 px-3 py-2 text-center text-lg font-bold text-ink">{{ quantity() }}</output>
      <button
        type="button"
        aria-label="Augmenter la quantité"
        class="size-10 rounded-none bg-transparent p-0 text-2xl font-normal text-ink shadow-none hover:bg-surface-sunk active:bg-surface-sunk"
        (click)="increase()"
      >
        +
      </button>
    </span>
    <label [for]="id" class="text-ink-soft">quantité</label>
  `,
})
export class QuantityStepper {
  readonly quantity = model.required<number>();
  protected readonly id = `quantity-${++steppers}`;
  protected readonly atFewest = computed(() => this.quantity() === FEWEST);

  protected decrease(): void {
    this.quantity.update((quantity) => Math.max(FEWEST, quantity - 1));
  }

  protected increase(): void {
    this.quantity.update((quantity) => quantity + 1);
  }
}
