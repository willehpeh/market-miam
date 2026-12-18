import { ChangeDetectionStrategy, Component, inject, input, OnDestroy, OnInit } from '@angular/core';
import { BackToStorefrontHeader } from '../layout/back-to-storefront-header';
import { StorefrontFacade } from '../storefront.facade';
import { BasketFacade } from '../basket/basket.facade';
import { OrderFacade } from './order.facade';

@Component({
  selector: 'app-order-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackToStorefrontHeader],
  template: `
    @if (storefront(); as storefront) {
      <app-back-to-storefront-header [name]="storefront.name" />
      <div class="px-5 py-6 lg:px-8 lg:py-10">
        <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Commande envoyée</h1>
        <p class="mt-4 text-lg text-ink">Votre commande est envoyée à {{ storefront.name }}.</p>
        <p class="mt-2 text-base text-ink-soft">Votre carte n'est débitée que si la commande est acceptée.</p>
      </div>
    }
  `,
})
export class OrderPage implements OnInit, OnDestroy {
  readonly marketId = input.required<string>();
  readonly date = input.required<string>();
  readonly orderId = input.required<string>();
  protected readonly storefront = inject(StorefrontFacade).published;
  private readonly order = inject(OrderFacade);

  constructor() {
    inject(BasketFacade).ordered();
  }

  ngOnInit(): void {
    this.order.follow({ marketId: this.marketId(), date: this.date(), orderId: this.orderId() });
  }

  ngOnDestroy(): void {
    this.order.leave();
  }
}
