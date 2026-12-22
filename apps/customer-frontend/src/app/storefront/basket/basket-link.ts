import { booleanAttribute, ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Euros } from '../../core/euros';

@Component({
  selector: 'app-basket-link',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', '[class.h-24]': 'holdsLines() && !docksOnDesktop()' },
  imports: [RouterLink],
  template: `
    @if (holdsLines()) {
      <a
        routerLink="/panier"
        queryParamsHandling="preserve"
        [attr.aria-label]="dishCount() ? label() : null"
        class="fixed inset-x-3 bottom-4 z-10 mx-auto flex min-h-14 max-w-xl items-center gap-3 rounded-pill bg-brand px-5 text-lg font-bold text-white no-underline shadow-soft"
        [class]="docksOnDesktop() ? 'lg:static lg:mx-0 lg:max-w-none' : ''"
      >
        @if (dishCount()) {
          <span class="grid h-7 min-w-7 place-items-center rounded-pill bg-white/20 px-2 text-sm">{{ dishCount() }}</span>
          <span class="grow">Voir le panier</span>
          <span>{{ total().label() }}</span>
        } @else {
          <i class="fa-solid fa-basket-shopping" aria-hidden="true"></i>
          <span>Panier</span>
        }
      </a>
    }
  `,
})
export class BasketLink {
  readonly dishCount = input.required<number>();
  readonly total = input.required<Euros>();
  readonly holdsLines = input(false);
  readonly docksOnDesktop = input(false, { transform: booleanAttribute });
  protected readonly label = computed(() => {
    const dishes = this.dishCount() === 1 ? 'plat' : 'plats';
    return `Panier : ${this.dishCount()} ${dishes}, ${this.total().label()}`;
  });
}
