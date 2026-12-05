import { Alert } from '../../core/alert';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { BasketFacade } from './basket.facade';

@Component({
  selector: 'app-basket-emptied',
  imports: [Alert],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (emptied()) {
      <app-alert>Le marché est terminé : votre panier a été vidé.</app-alert>
    }
  `,
})
export class BasketEmptied {
  protected readonly emptied = inject(BasketFacade).emptied;
}
