import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { BasketFacade } from './basket.facade';

@Component({
  selector: 'app-basket-emptied',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (emptied()) {
      <p role="alert" class="font-semibold text-brand">Le marché est terminé : votre panier a été vidé.</p>
    }
  `,
})
export class BasketEmptied {
  protected readonly emptied = inject(BasketFacade).emptied;
}
