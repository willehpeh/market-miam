import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { VatRate } from './vat-rate';
import { RatePick } from './rate-pick';

@Component({
  selector: 'mm-rate-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    <div class="grid grid-cols-3 gap-2">
      @for (rate of rates(); track rate.basisPoints()) {
        <label class="choice">
          <input type="radio" [name]="name()" [checked]="pick().isChosen(rate)" (change)="pick().choose(rate)" />
          {{ rate.label() }}
        </label>
      }
    </div>
    <label class="choice">
      <input type="radio" [name]="name()" [checked]="pick().other()" (change)="pick().chooseOther()" />
      Autre taux
    </label>
    @if (pick().other()) {
      <div class="flex items-center gap-2 pl-8">
        <input #field type="text" inputmode="decimal" aria-label="Autre taux, en pourcentage" class="w-28"
               [value]="pick().otherText()" (input)="pick().otherText.set(field.value)" />
        <span>%</span>
      </div>
      @switch (pick().refusal()) {
        @case ('invalid') {
          <p role="alert" class="pl-8 text-sm text-danger">Un taux de 0 à 20 %, avec une décimale au plus.</p>
        }
        @case ('in-use') {
          <p role="alert" class="pl-8 text-sm text-danger">Ce taux est déjà utilisé.</p>
        }
      }
    }
  `
})
export class RatePicker {
  readonly rates = input.required<VatRate[]>();
  readonly pick = input.required<RatePick>();
  readonly name = input.required<string>();
}
