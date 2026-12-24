import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ItemViewModel, onlyFormatOf } from '../storefront-view-model';

@Component({
  selector: 'app-item-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @let dish = item();
    <button
      type="button"
      class="flex w-full items-start justify-start gap-4 rounded-none bg-transparent px-0 py-4 text-left font-normal text-ink shadow-none hover:bg-transparent active:scale-100 active:bg-transparent"
      [attr.aria-describedby]="hasBadge() ? badgeId() : null"
      (click)="chosen.emit(dish)"
    >
      <span class="min-w-0 flex-1">
        <span class="block text-lg font-bold" [class.text-ink]="!dish.soldOut" [class.text-neutral-500]="dish.soldOut">{{ dish.name }}</span>
        @if (onlyFormat(); as format) {
          <span class="block text-base font-semibold text-ink-soft">{{ format.name }}</span>
        }
        @if (dish.description) {
          <span class="mt-1 line-clamp-2 text-base text-ink-soft">{{ dish.description }}</span>
        }
        @if (dish.price.label(); as label) {
          <span class="mt-2 block text-base font-bold" [class.text-ink]="!dish.soldOut" [class.text-neutral-500]="dish.soldOut">{{ label }}</span>
        }
        <!-- Availability is the badge's text, never the greying alone (decision 20), and the
             row stays tappable: a customer may still want to read what they missed. -->
        @if (dish.soldOut) {
          <span class="kicker mt-2 inline-block rounded-pill bg-line-strong px-2 py-0.5 normal-case text-neutral-600">Épuisé</span>
        }
      </span>
      <span class="relative flex shrink-0 justify-end" [class.self-end]="!dish.photo">
        @if (dish.photo; as photo) {
          <img [src]="photo.src" [srcset]="photo.srcset" sizes="6rem" alt="" class="size-24 rounded-card object-cover" [class.grayscale]="dish.soldOut" />
        }
        @if (hasBadge()) {
          <span
            [id]="badgeId()"
            class="grid h-10 min-w-10 place-items-center rounded-pill px-2 text-base font-bold shadow-md"
            [class]="inBasket() ? 'bg-brand text-white' : 'bg-surface text-brand ring-1 ring-line-strong'"
            [class.absolute]="dish.photo"
            [class.-right-1.5]="dish.photo"
            [class.-bottom-1.5]="dish.photo"
          >
            @if (inBasket(); as inBasket) {
              {{ inBasket }}<span class="sr-only"> dans votre panier</span>
            } @else {
              <i class="fa-solid fa-plus" aria-hidden="true"></i><span class="sr-only">Ajouter au panier</span>
            }
          </span>
        }
      </span>
    </button>
  `,
})
export class ItemRow {
  readonly item = input.required<ItemViewModel>();
  readonly inBasket = input<number>();
  readonly orderable = input(false);
  readonly chosen = output<ItemViewModel>();
  protected readonly onlyFormat = computed(() => onlyFormatOf(this.item()));
  protected readonly hasBadge = computed(() => this.inBasket() || (this.orderable() && !this.item().soldOut));
  protected readonly badgeId = computed(() => `item-row-badge-${this.item().itemId}`);
}
