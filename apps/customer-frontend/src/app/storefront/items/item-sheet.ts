import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal, viewChild } from '@angular/core';
import { BottomSheet } from '../../core/bottom-sheet';
import { Euros } from '../../core/euros';
import { QuantityStepper } from '../../core/quantity-stepper';
import { BasketLine } from '../basket/basket-line';
import { PricedLine } from '../basket/priced-line';
import { FormatViewModel, ItemViewModel } from '../storefront-view-model';

const nothing = (): void => undefined;

@Component({
  selector: 'app-item-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  imports: [BottomSheet, NgTemplateOutlet, QuantityStepper],
  template: `
    <ng-template #format let-format let-nameId="nameId" let-held="held">
      <span class="flex items-baseline justify-between gap-3">
        <span [attr.id]="nameId" class="text-lg font-bold text-ink">{{ format.name }}</span>
        @if (format.priceLabel) {
          <span class="shrink-0 text-lg font-semibold text-ink">{{ format.priceLabel }}</span>
        }
      </span>
      @if (held) {
        <span class="block text-base text-ink-soft">{{ held }} dans votre panier</span>
      }
      @if (format.description) {
        <span class="mt-1 block whitespace-pre-line text-base text-ink-soft">{{ format.description }}</span>
      }
    </ng-template>
    <app-bottom-sheet labelledBy="item-sheet-title" (closed)="closed()">
      <ng-template>
        @if (item(); as item) {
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
            @if (orderable()) {
              <fieldset class="mt-5 border-t border-line pt-4">
                <legend class="field-label float-left">Formats</legend>
                <div class="clear-left pt-1">
                  @for (variant of variants; track variant.name) {
                    <label class="flex cursor-pointer items-start gap-3 border-t border-line py-3">
                      <input
                        type="radio"
                        name="item-sheet-format"
                        class="mt-1 size-5 shrink-0 accent-brand"
                        [attr.aria-labelledby]="'item-sheet-format-' + $index"
                        [checked]="chosen()?.name === variant.name"
                        (change)="chosen.set(variant)"
                      />
                      <span class="min-w-0 flex-1">
                        <ng-container
                          *ngTemplateOutlet="format; context: { $implicit: variant, nameId: 'item-sheet-format-' + $index, held: heldPerFormat().get(variant.name) }"
                        />
                      </span>
                    </label>
                  }
                </div>
              </fieldset>
            } @else {
              <p class="field-label mt-5 border-t border-line pt-4">Formats</p>
              <ul class="mt-1">
                @for (variant of variants; track variant.name) {
                  <li class="border-t border-line py-3">
                    <ng-container *ngTemplateOutlet="format; context: { $implicit: variant }" />
                  </li>
                }
              </ul>
            }
          }
          <!-- One line for the whole dish, every format included (ALLERGENS-PLAN.md decision 1). -->
          <p class="field-label mt-5 border-t border-line pt-4">Allergènes</p>
          <p class="mt-1 text-base text-ink-soft">{{ item.allergens }}</p>
          @if (item.soldOut) {
            <p class="mt-6 text-center text-lg font-semibold text-ink-soft">Ce plat est épuisé pour aujourd'hui.</p>
          } @else if (orderable() && inBasket(); as inBasket) {
            <app-quantity-stepper
              class="mt-6"
              [quantity]="inBasket.quantity"
              [fewest]="0"
              (quantityChange)="change(inBasket, $event)"
            />
            <p class="mt-4 py-3 text-center text-lg font-bold text-ink">Dans votre panier · {{ inBasket.price().label() }}</p>
          } @else if (orderable() && draft(); as draft) {
            <app-quantity-stepper class="mt-6" [(quantity)]="quantity" />
            <button type="button" class="mt-4 w-full rounded-pill bg-brand px-5 py-3 text-lg font-bold text-white" (click)="add(item)">
              Ajouter au panier · {{ draft.price().label() }}
            </button>
          }
        }
      </ng-template>
    </app-bottom-sheet>
  `,
})
export class ItemSheet {
  readonly items = input.required<ItemViewModel[]>();
  readonly takingOrders = input(false);
  readonly lines = input<PricedLine[]>([]);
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
  private readonly itemsLines = computed(() => this.lines().filter((line) => line.itemId === this.item()?.itemId));
  protected readonly inBasket = computed(() => this.itemsLines().find((line) => line.variant === this.chosen()?.name));
  protected readonly heldPerFormat = computed(() => new Map(this.itemsLines().map((line) => [line.variant, line.quantity])));
  protected readonly draft = computed(() => {
    const item = this.item();
    const price = this.chosen()?.price ?? item?.price;
    return item && price !== undefined ? new PricedLine(item.itemId, item.name, Euros.ofCents(price), this.quantity()) : null;
  });
  private readonly sheet = viewChild.required(BottomSheet);
  private onceClosed = nothing;

  open(item: ItemViewModel): void {
    this.opened.set(item);
    this.quantity.set(1);
    this.chosen.set(null);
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

  protected add(item: ItemViewModel): void {
    const line = { itemId: item.itemId, quantity: this.quantity(), variant: this.chosen()?.name };
    this.closeThen(() => this.added.emit(line));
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
