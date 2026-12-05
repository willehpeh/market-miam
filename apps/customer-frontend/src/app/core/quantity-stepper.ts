import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';

let steppers = 0;

@Component({
  selector: 'app-quantity-stepper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex items-center gap-3' },
  template: `
    <span class="inline-flex items-center rounded-card border-2 border-ink">
      <button
        type="button"
        [aria-label]="removes() ? 'Retirer du panier' : 'Diminuer la quantité'"
        class="icon-btn size-10 text-2xl font-normal"
        [aria-disabled]="atFewest()"
        (click)="decrease()"
      >
        @if (removes()) {
          <i class="fa-solid fa-trash-can text-lg" aria-hidden="true"></i>
        } @else {
          <i class="fa-solid fa-minus text-lg" aria-hidden="true"></i>
        }
      </button>
      <output [id]="id" class="min-w-10 px-3 py-2 text-center text-lg font-bold text-ink">{{ quantity() }}</output>
      <button
        type="button"
        aria-label="Augmenter la quantité"
        [attr.aria-describedby]="increaseDescribedBy()"
        class="icon-btn size-10 text-2xl font-normal"
        (click)="increase()"
      >
        <i class="fa-solid fa-plus text-lg" aria-hidden="true"></i>
      </button>
    </span>
    <label [for]="id" class="text-ink-soft" [class.sr-only]="!labelShown()">quantité</label>
  `,
})
export class QuantityStepper {
  readonly quantity = model.required<number>();
  readonly labelShown = input(true);
  readonly fewest = input(1);
  readonly canIncrease = input(true);
  readonly increaseDescribedBy = input<string | null>(null);
  readonly increaseRefused = output();
  protected readonly id = `quantity-${++steppers}`;
  protected readonly atFewest = computed(() => this.quantity() === this.fewest());
  protected readonly removes = computed(() => this.fewest() === 0 && this.quantity() === 1);

  protected decrease(): void {
    this.quantity.update((quantity) => Math.max(this.fewest(), quantity - 1));
  }

  protected increase(): void {
    if (this.canIncrease()) {
      this.quantity.update((quantity) => quantity + 1);
    } else {
      this.increaseRefused.emit();
    }
  }
}
