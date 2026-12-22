import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { BottomSheet } from '../../core/bottom-sheet';
import { SheetActions } from '../../core/sheet-actions';
import { ReadMore } from '../../core/read-more';
import { Euros } from '../../core/euros';
import { QuantityStepper } from '../../core/quantity-stepper';
import { FormatChoice } from './format-choice';
import { FormatSummary } from './format-summary';
import { BasketLine } from '../basket/basket-line';
import { CAP_WARNING, CapWarning } from '../basket/cap-warning';
import { ORDER_CAP } from '../basket/order-cap';
import { PricedLine } from '../basket/priced-line';
import { FormatViewModel, ItemViewModel } from '../storefront-view-model';

const nothing = (): void => undefined;

@Component({
  selector: 'app-item-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  imports: [BottomSheet, SheetActions, ReadMore, CapWarning, FormatChoice, FormatSummary, QuantityStepper],
  template: `
    <app-bottom-sheet labelledBy="item-sheet-title" (closed)="closed()">
      <ng-template>
        @if (item(); as item) {
          <div class="p-5 pt-12">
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
            @if (item.price.label(); as label) {
              <p class="shrink-0 text-2xl font-bold text-ink">{{ label }}</p>
            }
          </div>
          <app-read-more class="mt-3 text-lg text-ink-soft" [text]="item.description" />
          @if (item.variants; as variants) {
            @if (orderable()) {
              <app-format-choice [formats]="variants" [held]="heldPerFormat()" [describedBy]="chosen() ? null : formatPrompt" [(chosen)]="chosen" />
            } @else {
              <p class="field-label mt-5 border-t border-line pt-4">Formats</p>
              <ul class="mt-1">
                @for (variant of variants; track variant.id) {
                  <li class="border-t border-line py-3">
                    <app-format-summary [format]="variant" />
                  </li>
                }
              </ul>
            }
          }
          <!-- One line for the whole dish, every format included (ALLERGENS-PLAN.md decision 1). -->
          <p class="field-label mt-5 border-t border-line pt-4">Allergènes</p>
          <p class="mt-1 text-base text-ink-soft">{{ item.allergens }}</p>
          </div>
        }
      </ng-template>
      @if (item(); as item) {
        @if (item.soldOut || orderable()) {
          <ng-template appSheetActions>

          @if (item.soldOut) {
            <p class="mt-6 text-center text-lg font-semibold text-ink-soft">Ce plat est épuisé pour aujourd'hui.</p>
          } @else if (draft()?.soldOut) {
            <p role="status" class="mt-6 text-center text-lg font-semibold text-ink-soft">Ce format est épuisé.</p>
          } @else if (orderable() && inBasket(); as inBasket) {
            <app-quantity-stepper
              class="mt-6"
              [quantity]="inBasket.quantity"
              [fewest]="0"
              [canIncrease]="!lineRaisingOverCap()"
              [increaseDescribedBy]="lineRaisingOverCap() ? capWarning : null"
              (quantityChange)="change(inBasket, $event)"
              (increaseRefused)="pressedOverCap.set(true)"
            />
            @if (lineRaisingOverCap()) {
              <app-cap-warning class="mt-4 text-center" [alerted]="pressedOverCap()" />
            }
            <p class="mt-4 py-3 text-center text-lg font-bold text-ink">Dans votre panier · {{ inBasket.price().label() }}</p>
          } @else if (orderable() && draft(); as draft) {
            <app-quantity-stepper
              class="mt-6"
              [(quantity)]="quantity"
              [canIncrease]="!draftRaisingOverCap()"
              [increaseDescribedBy]="draftRaisingOverCap() ? capWarning : null"
              (increaseRefused)="pressedOverCap.set(true)"
            />
            @if (draftRaisingOverCap()) {
              <app-cap-warning class="mt-4 text-center" [alerted]="pressedOverCap()" />
            }
            <button
              type="button"
              class="mt-4 w-full rounded-pill bg-brand px-5 py-3 text-lg font-bold text-white"
              [attr.aria-describedby]="draftOverCap() ? capWarning : null"
              (click)="add(draft)"
            >
              Ajouter au panier · {{ draft.price().label() }}
            </button>
          } @else {
            <p [id]="formatPrompt" class="py-3 text-center text-lg font-semibold text-ink-soft">Choisissez un format</p>
          }
          </ng-template>
        }
      }
    </app-bottom-sheet>
  `,
})
export class ItemSheet {
  readonly items = input.required<ItemViewModel[]>();
  readonly takingOrders = input(false);
  readonly lines = input<PricedLine[]>([]);
  readonly total = input(Euros.ofCents(0));
  readonly added = output<BasketLine>();
  readonly changed = output<BasketLine>();
  private readonly opened = signal<ItemViewModel | null>(null);
  protected readonly item = computed(() => {
    const opened = this.opened();
    return opened && (this.items().find((item) => item.itemId === opened.itemId) ?? { ...opened, soldOut: true });
  });
  protected readonly orderable = computed(() => this.takingOrders() && !this.item()?.soldOut);
  protected readonly quantity = signal(1);
  protected readonly chosen = signal<FormatViewModel | null>(null);
  private readonly dishLines = computed(() => this.lines().filter((line) => line.itemId === this.item()?.itemId));
  protected readonly inBasket = computed(() => this.dishLines().find((line) => line.variantId === this.chosen()?.id));
  protected readonly heldPerFormat = computed(() => new Map(this.dishLines().map((line) => [line.variantId, line.quantity])));
  protected readonly draft = computed(() => {
    const item = this.item();
    return item && item.price.priced(item, { itemId: item.itemId, quantity: this.quantity(), variantId: this.chosen()?.id });
  });
  private readonly cap = ORDER_CAP;
  protected readonly capWarning = CAP_WARNING;
  protected readonly formatPrompt = 'format-prompt';
  protected readonly draftRaisingOverCap = computed(() => {
    const draft = this.draft();
    return !!draft && this.cap.refusesAdding(draft.price().plus(draft.unitPrice), this.total());
  });
  protected readonly draftOverCap = computed(() => {
    const draft = this.draft();
    return !!draft && this.cap.refusesAdding(draft.price(), this.total());
  });
  protected readonly lineRaisingOverCap = computed(() => {
    const line = this.inBasket();
    return !!line && this.cap.refusesAdding(line.unitPrice, this.total());
  });
  protected readonly pressedOverCap = linkedSignal({
    source: () => [this.draftRaisingOverCap(), this.lineRaisingOverCap()],
    computation: () => false,
  });
  private readonly sheet = viewChild.required(BottomSheet);
  private onceClosed = nothing;

  open(item: ItemViewModel): void {
    this.opened.set(item);
    this.quantity.set(1);
    this.chosen.set(null);
    this.pressedOverCap.set(false);
    this.sheet().open();
  }

  protected change(line: PricedLine, quantity: number): void {
    const changed = line.changedTo(quantity);
    if (quantity === 0) {
      this.closeThen(() => this.changed.emit(changed));
    } else {
      this.changed.emit(changed);
    }
  }

  protected add(draft: PricedLine): void {
    if (this.draftOverCap()) {
      this.pressedOverCap.set(true);
    } else {
      this.closeThen(() => this.added.emit(draft.basketLine()));
    }
  }

  protected closed(): void {
    this.onceClosed();
    this.onceClosed = nothing;
  }

  private closeThen(send: () => void): void {
    this.onceClosed = send;
    this.sheet().close();
  }
}
