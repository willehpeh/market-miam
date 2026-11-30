import { ChangeDetectionStrategy, Component, computed, ElementRef, input, signal, viewChild, ViewEncapsulation } from '@angular/core';
import { Euros } from '../../core/euros';
import { BasketLine } from '../basket/basket-line';
import { ItemViewModel } from '../storefront-view-model';
import { DragToDismiss } from '../../core/drag-to-dismiss';

@Component({
  selector: 'app-item-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'contents' },
  imports: [DragToDismiss],
  styles: `
    .item-sheet {
      transform: translateY(100%);
      transition-property: transform, overlay, display;
      transition-duration: 0.3s;
      transition-timing-function: ease-out;
      transition-behavior: allow-discrete;
    }
    .item-sheet[open] {
      transform: translateY(0);
    }
    .item-sheet.closing {
      transform: translateY(100%);
    }
    @starting-style {
      .item-sheet[open] {
        transform: translateY(100%);
      }
    }
    .item-sheet::backdrop {
      background-color: rgb(0 0 0 / 0);
      transition-property: background-color, overlay, display;
      transition-duration: 0.3s;
      transition-timing-function: ease-out;
      transition-behavior: allow-discrete;
    }
    .item-sheet[open]::backdrop {
      background-color: rgb(0 0 0 / 0.5);
    }
    .item-sheet.closing::backdrop {
      background-color: rgb(0 0 0 / 0);
    }
    @starting-style {
      .item-sheet[open]::backdrop {
        background-color: rgb(0 0 0 / 0);
      }
    }
    @media (min-width: 40rem) {
      .item-sheet {
        transform: scale(0.96);
        opacity: 0;
        transition-property: transform, opacity, overlay, display;
      }
      .item-sheet[open] {
        transform: scale(1);
        opacity: 1;
      }
      .item-sheet.closing {
        transform: scale(0.96);
        opacity: 0;
      }
      @starting-style {
        .item-sheet[open] {
          transform: scale(0.96);
          opacity: 0;
        }
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .item-sheet,
      .item-sheet::backdrop {
        transition: none;
      }
    }
  `,
  template: `
    <!-- eslint-disable-next-line @angular-eslint/template/click-events-have-key-events, @angular-eslint/template/interactive-supports-focus -- native dialog closes on Escape; click is backdrop-dismiss only -->
    <dialog
      #dialog
      aria-labelledby="item-sheet-title"
      class="item-sheet mx-auto mb-0 mt-auto w-full max-w-xl rounded-t-3xl bg-canvas p-0 sm:mb-auto sm:mt-auto sm:rounded-3xl"
      [class.closing]="closing()"
      [style]="dragStyle()"
      (click)="dismissOnBackdrop($event)"
      (close)="onClosed()"
      (transitionend)="onSlideEnd($event)"
    >
      @if (item(); as item) {
        <div
          class="h-[80dvh] overflow-y-auto overscroll-y-none p-5 pt-2 sm:h-auto sm:max-h-[85dvh] sm:pt-5"
          [appDragToDismiss]="dialog"
          (dragTo)="dragOffset.set($event)"
          (dismissed)="dismiss()"
        >
          <div class="-mt-1 mb-2 flex cursor-grab justify-center py-2 sm:hidden">
            <span class="h-1.5 w-10 rounded-pill bg-line-strong"></span>
          </div>
          @if (item.photo; as photo) {
            <!-- Same srcset as the card, so this is usually a cache hit on the photo the
                 card already loaded. sizes: the sheet's max-w-xl minus its p-5. -->
            <img
              [src]="photo.src"
              [srcset]="photo.srcset"
              sizes="(min-width: 36rem) 33.5rem, calc(100vw - 2.5rem)"
              alt=""
              class="aspect-4/3 w-full rounded-card object-cover"
            />
          } @else {
            <!-- Surface here, canvas on the card: the placeholder is the quiet panel against
                 whatever it sits on, and the sheet itself is canvas. -->
            <span class="grid aspect-4/3 w-full place-items-center rounded-card bg-surface text-4xl text-line-strong">
              <i class="fa-solid fa-utensils" aria-hidden="true"></i>
            </span>
          }
          <div class="mt-5 flex items-baseline justify-between gap-3">
            <h3 id="item-sheet-title" class="text-2xl font-bold text-ink">{{ item.name }}</h3>
            @if (item.priceLabel) {
              <p class="shrink-0 text-2xl font-bold text-ink">{{ item.priceLabel }}</p>
            }
          </div>
          <p class="mt-3 whitespace-pre-line text-lg text-ink-soft">{{ item.description }}</p>
          @if (item.variants; as variants) {
            <p class="field-label mt-5 border-t border-line pt-4">Formats</p>
            <ul class="mt-1">
              @for (variant of variants; track variant.name) {
                <li class="border-t border-line py-3">
                  <span class="flex items-baseline justify-between gap-3">
                    <span class="text-lg font-bold text-ink">{{ variant.name }}</span>
                    @if (variant.priceLabel) {
                      <span class="shrink-0 text-lg font-semibold text-ink">{{ variant.priceLabel }}</span>
                    }
                  </span>
                  @if (variant.description) {
                    <span class="mt-1 block whitespace-pre-line text-base text-ink-soft">{{ variant.description }}</span>
                  }
                </li>
              }
            </ul>
          }
          <!-- One line for the whole dish, every format included (ALLERGENS-PLAN.md decision 1). -->
          <p class="field-label mt-5 border-t border-line pt-4">Allergènes</p>
          <p class="mt-1 text-base text-ink-soft">{{ item.allergens }}</p>
          @if (item.soldOut) {
            <p class="mt-6 text-center text-lg font-semibold text-ink-soft">Ce plat est épuisé pour aujourd'hui.</p>
          } @else if (takingOrders() && line(); as line) {
            <div class="mt-6 flex items-center gap-3">
              <span class="inline-flex items-center rounded-card border-2 border-ink">
                <output id="item-sheet-quantity" class="min-w-10 px-3 py-2 text-center text-lg font-bold text-ink">{{ quantity() }}</output>
                <button
                  type="button"
                  aria-label="Augmenter la quantité"
                  class="size-10 rounded-none bg-transparent p-0 text-2xl font-normal text-ink shadow-none hover:bg-surface-sunk active:bg-surface-sunk"
                  (click)="quantity.set(quantity() + 1)"
                >
                  +
                </button>
              </span>
              <label for="item-sheet-quantity" class="text-ink-soft">quantité</label>
            </div>
            <button type="button" class="mt-4 w-full rounded-pill bg-brand px-5 py-3 text-lg font-bold text-white">
              Ajouter au panier · {{ line.price().label() }}
            </button>
          }
        </div>
      }
    </dialog>
  `,
})
export class ItemSheet {
  readonly items = input.required<ItemViewModel[]>();
  readonly takingOrders = input(false);
  private readonly opened = signal<ItemViewModel | null>(null);
  protected readonly item = computed(() => {
    const opened = this.opened();
    return opened && (this.items().find((item) => item.itemId === opened.itemId) ?? { ...opened, soldOut: true });
  });
  protected readonly dragOffset = signal<number | null>(null);
  protected readonly dragStyle = computed(() => {
    const offset = this.dragOffset();
    return offset === null ? null : { transform: `translateY(${offset}px)`, transition: 'none' };
  });
  protected readonly closing = signal(false);
  protected readonly quantity = signal(1);
  protected readonly line = computed(() => {
    const price = this.item()?.price;
    return price === undefined ? null : new BasketLine(Euros.ofCents(price), this.quantity());
  });
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  open(item: ItemViewModel): void {
    this.opened.set(item);
    this.dialog().nativeElement.showModal();
  }

  // The dialog element survives between items, and an <img> keeps its old pixels on a src
  // change until the new photo decodes. Tearing the content down on close means the next
  // open builds a fresh <img> and a fresh scroller — no previous item's photo while the new
  // one loads, no inherited scroll offset. The close event also covers Escape, which the
  // native dialog handles without going through dismiss().
  protected onClosed(): void {
    this.opened.set(null);
  }

  protected dismissOnBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) {
      this.dismiss();
    }
  }

  // Slide the sheet out via the `.closing` class while it stays in the top layer, then close on
  // transitionend — WebKit doesn't animate the native `overlay`/top-layer exit, so a plain close()
  // vanishes. Reduced-motion (and non-browser/test) skips straight to close.
  protected dismiss(): void {
    this.dragOffset.set(null);
    if (globalThis.matchMedia?.('(prefers-reduced-motion: no-preference)').matches) {
      this.closing.set(true);
    } else {
      this.dialog().nativeElement.close();
    }
  }

  protected onSlideEnd(event: TransitionEvent): void {
    if (event.propertyName === 'transform' && this.closing()) {
      this.closing.set(false);
      this.dialog().nativeElement.close();
    }
  }
}
