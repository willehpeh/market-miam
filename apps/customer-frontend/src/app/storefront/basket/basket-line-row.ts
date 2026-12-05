import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { QuantityStepper } from '../../core/quantity-stepper';
import { BasketLine } from './basket-line';
import { PricedLine } from './priced-line';

@Component({
  selector: 'app-basket-line-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [QuantityStepper],
  template: `
    @let line = this.line();
    <div role="group" [attr.aria-label]="line.name" class="flex items-center justify-between gap-4">
      <div class="min-w-0 flex-1">
        <p class="text-lg text-ink">{{ line.name }}</p>
        <p class="text-sm text-ink-soft">{{ line.unitPrice.label() }} l'unité</p>
      </div>
      @if (line.soldOut) {
        <div class="flex items-center gap-4">
          <p class="font-semibold text-ink-soft">Épuisé</p>
          <button type="button" class="quiet" (click)="changed.emit(line.changedTo(0))">Retirer</button>
        </div>
      } @else {
        <app-quantity-stepper
          [quantity]="line.quantity"
          [labelShown]="false"
          [fewest]="0"
          (quantityChange)="changed.emit(line.changedTo($event))"
        />
      }
      <p class="w-20 shrink-0 text-right text-lg font-bold text-ink" [class.line-through]="line.soldOut">{{ line.price().label() }}</p>
    </div>
  `,
})
export class BasketLineRow {
  readonly line = input.required<PricedLine>();
  readonly changed = output<BasketLine>();
}
