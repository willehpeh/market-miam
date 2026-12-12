import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Card } from '../core/card';
import { StorefrontAddress } from '../storefront/storefront-address';
import { StepBadge } from './step-badge';

@Component({
  selector: 'mm-ordering-setup',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Card, StepBadge],
  host: { class: 'contents' },
  template: `
    @if (doneCount() < stepCount()) {
      <mm-card>
        <p class="text-sm text-muted">
          1 · Vitrine publiée
          @if (address(); as url) {
            · <span class="font-bold text-ink">{{ url.label() }}</span>
          }
        </p>
        <div class="mt-4 flex items-start justify-between gap-4">
          <h2 class="text-2xl font-bold tracking-tight text-ink">2 · Préparer la prise de commande</h2>
          <p aria-hidden="true" class="shrink-0 text-3xl font-bold text-brand">
            {{ doneCount() }}<span class="text-lg font-normal text-muted">/{{ stepCount() }}</span>
          </p>
        </div>
        <div
          class="mt-4 h-1.5 overflow-hidden rounded-pill bg-surface-sunk"
          role="progressbar"
          aria-label="Étapes terminées"
          aria-valuemin="0"
          [attr.aria-valuemax]="stepCount()"
          [attr.aria-valuenow]="doneCount()"
        >
          <div class="h-full rounded-pill bg-brand transition-all" [style.width.%]="doneCount() / stepCount() * 100"></div>
        </div>
        <ul class="mt-2 divide-y divide-line">
          @for (step of steps(); track step.title; let index = $index) {
            <li>
              @if (step.link; as link) {
                <a [routerLink]="link" class="flex items-center gap-4 py-5 no-underline">
                  <mm-step-badge [done]="step.done" [number]="index + 1" />
                  <p class="flex-1 text-lg font-bold text-ink">{{ step.title }}</p>
                  <span aria-hidden="true" class="text-2xl leading-none text-muted">›</span>
                </a>
              } @else {
                <div class="flex items-center gap-4 py-5">
                  <mm-step-badge [done]="step.done" [number]="index + 1" />
                  <p class="flex-1 text-lg font-bold text-ink">{{ step.title }}</p>
                </div>
              }
            </li>
          }
        </ul>
      </mm-card>
    }
  `
})
export class OrderingSetup {
  readonly address = input.required<StorefrontAddress | null>();
  readonly stripeConnected = input.required<boolean>();
  readonly canTakePayments = input.required<boolean>();
  readonly chargesVat = input.required<boolean>();
  readonly vatRatesSet = input.required<boolean>();

  readonly steps = computed(() => [
    { title: 'Connecter Stripe', link: '/dashboard/stripe', done: this.stripeConnected() },
    ...(this.chargesVat() ? [{ title: 'Vos taux de TVA', link: '/dashboard/vat-rates', done: this.vatRatesSet() }] : []),
    { title: 'Vérifications de Stripe', link: null, done: this.canTakePayments() },
  ]);
  readonly stepCount = computed(() => this.steps().length);
  readonly doneCount = computed(() => this.steps().filter((step) => step.done).length);
}
