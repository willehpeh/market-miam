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
                <a [routerLink]="link" class="flex items-center gap-4 py-5 no-underline" [attr.aria-describedby]="step.detail ? 'step-' + index + '-detail' : null">
                  <mm-step-badge [done]="step.done" [number]="index + 1" />
                  <div class="flex-1">
                    <p class="text-lg font-bold text-ink">{{ step.title }}</p>
                    @if (step.detail) {
                      <p [id]="'step-' + index + '-detail'" class="text-sm text-muted">{{ step.detail }}</p>
                    }
                  </div>
                  <i class="fa-solid fa-chevron-right text-xs text-muted" aria-hidden="true"></i>
                </a>
              } @else {
                <div
                  role="group"
                  class="py-5"
                  [attr.aria-labelledby]="'step-' + index + '-title'"
                  [attr.aria-describedby]="step.detail ? 'step-' + index + '-detail' : null"
                >
                  <div class="flex items-center gap-4">
                    <mm-step-badge [done]="step.done" [number]="index + 1" />
                    <div class="flex-1">
                      <p [id]="'step-' + index + '-title'" class="text-lg font-bold text-ink">{{ step.title }}</p>
                      @if (step.detail) {
                        <p [id]="'step-' + index + '-detail'" class="text-sm text-muted">{{ step.detail }}</p>
                      }
                    </div>
                  </div>
                  @if (step.detail) {
                    <div class="mt-3 pl-13">
                      <ng-content />
                    </div>
                  }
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
  readonly awaitingDetails = input.required<boolean>();
  readonly canTakePayments = input.required<boolean>();
  readonly chargesVat = input.required<boolean>();
  readonly vatRatesSet = input.required<boolean>();

  private readonly checking = computed(() => this.stripeConnected() && !this.canTakePayments());

  readonly steps = computed(() => [
    {
      title: 'Connecter Stripe',
      link: '/dashboard/stripe',
      done: this.stripeConnected(),
      detail: this.awaitingDetails() ? 'À terminer sur Stripe' : null,
    },
    ...(this.chargesVat() ? [{ title: 'Vos taux de TVA', link: '/dashboard/vat-rates', done: this.vatRatesSet(), detail: null }] : []),
    {
      title: 'Vérifications de Stripe',
      link: null,
      done: this.canTakePayments(),
      detail: this.checking() ? 'Stripe vérifie vos informations' : null,
    },
  ]);
  readonly stepCount = computed(() => this.steps().length);
  readonly doneCount = computed(() => this.steps().filter((step) => step.done).length);
}
