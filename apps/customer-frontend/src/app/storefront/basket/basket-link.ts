import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Euros } from '../../core/euros';

@Component({
  selector: 'app-basket-link',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', '[class.h-24]': 'holdsLines()' },
  imports: [RouterLink],
  template: `
    @if (dishCount()) {
      <a
        routerLink="/panier"
        queryParamsHandling="preserve"
        [aria-label]="label()"
        class="fixed inset-x-3 bottom-4 z-10 mx-auto flex min-h-14 max-w-xl items-center justify-center gap-3 rounded-card bg-brand text-xl font-bold text-white no-underline shadow-soft"
      >
        <i class="fa-solid fa-basket-shopping" aria-hidden="true"></i>
        <span>{{ dishCount() }} · {{ total().label() }}</span>
      </a>
    } @else if (holdsLines()) {
      <a
        routerLink="/panier"
        queryParamsHandling="preserve"
        class="fixed inset-x-3 bottom-4 z-10 mx-auto flex min-h-14 max-w-xl items-center justify-center gap-3 rounded-card bg-brand text-xl font-bold text-white no-underline shadow-soft"
      >
        <i class="fa-solid fa-basket-shopping" aria-hidden="true"></i>
        <span>Panier</span>
      </a>
    }
  `,
})
export class BasketLink {
  readonly dishCount = input.required<number>();
  readonly total = input.required<Euros>();
  readonly holdsLines = input(false);
  protected readonly label = computed(() => {
    const dishes = this.dishCount() === 1 ? 'plat' : 'plats';
    return `Panier : ${this.dishCount()} ${dishes}, ${this.total().label()}`;
  });
}
