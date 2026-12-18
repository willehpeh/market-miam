import { ChangeDetectionStrategy, Component, computed, inject, input, OnDestroy, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BackToStorefrontHeader } from '../layout/back-to-storefront-header';
import { StorefrontFacade } from '../storefront.facade';
import { BasketFacade } from '../basket/basket.facade';
import { Euros } from '../../core/euros';
import { codeInPairs, contentsOf } from './order';
import { frameOf, leadsBackToTheStorefront } from './order-frame';
import { OrderFacade } from './order.facade';

@Component({
  selector: 'app-order-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackToStorefrontHeader, RouterLink],
  template: `
    @if (storefront(); as storefront) {
      <app-back-to-storefront-header [name]="storefront.name" />
      <div class="px-5 py-6 lg:px-8 lg:py-10">
        @if (code(); as code) {
          <h1 class="text-sm font-semibold uppercase tracking-widest text-ink-soft">Votre code</h1>
          <p class="mt-3 rounded-2xl border-2 border-ink bg-surface py-5 text-center text-6xl font-bold tracking-widest text-ink">{{ code }}</p>
          <p class="mt-4 text-lg text-ink">Montrez ce code au stand de {{ storefront.name }} pour retirer votre commande.</p>
        } @else {
          <h1 class="text-3xl font-bold tracking-tight text-ink lg:text-4xl">Commande envoyée</h1>
          <p class="mt-4 text-lg text-ink">Votre commande est envoyée à {{ storefront.name }}.</p>
          <p class="mt-2 text-base text-ink-soft">Votre carte n'est débitée que si la commande est acceptée.</p>
        }
        @if (contents(); as contents) {
          <section class="mt-6 rounded-xl border-2 border-ink bg-surface px-4 pb-3">
            <ul>
              @for (line of contents.lines; track $index) {
                <li class="flex items-baseline gap-3 border-b-2 border-dashed border-line py-3">
                  <span class="w-8 shrink-0 text-ink-soft">{{ line.quantity }} ×</span>
                  <span class="min-w-0 flex-1 text-ink">{{ line.name }}@if (line.variant) { · {{ line.variant }}}</span>
                  <span class="shrink-0 text-ink">{{ euros(line.total) }}</span>
                </li>
              }
            </ul>
            <p class="flex justify-between pt-3 text-xl font-bold text-ink">
              <span>Total TTC</span>
              <span>{{ euros(contents.total) }}</span>
            </p>
          </section>
        }
        @if (leadsBack()) {
          <a routerLink="/" queryParamsHandling="preserve" class="btn-link-alt mt-6">Retour à la vitrine</a>
        }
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
  protected readonly code = computed(() => codeInPairs(this.order.followed()));
  protected readonly contents = computed(() => contentsOf(this.order.followed()));
  protected readonly leadsBack = computed(() => leadsBackToTheStorefront(frameOf(this.order.followed() ?? { state: 'not-yet-known' })));

  constructor() {
    inject(BasketFacade).ordered();
  }

  ngOnInit(): void {
    this.order.follow({ marketId: this.marketId(), date: this.date(), orderId: this.orderId() });
  }

  ngOnDestroy(): void {
    this.order.leave();
  }

  protected euros(cents: number): string {
    return Euros.ofCents(cents).label();
  }
}
