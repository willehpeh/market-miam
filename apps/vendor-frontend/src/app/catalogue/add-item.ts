import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { applyEach, applyWhen, form, FormField, required, validate } from '@angular/forms/signals';
import { ITEM_PHOTO_PREVIEW_TRANSFORMATION } from '@market-miam/common';
import { Card } from '../core/card';
import { MoveButtons } from '../core/move-buttons';
import { PhotoButton } from '../core/photo-button';
import { Arrangement } from '../core/arrangement';
import { Spinner } from '../core/spinner';
import { Attempt } from '../core/attempt';
import { CloudinaryUrlPipe } from '../core/cloudinary-url.pipe';
import { DismissOnOutsidePress } from '../core/dismiss-on-outside-press';
import { CatalogueFacade } from './catalogue.facade';
import { Dish } from './dish';
import { NamedFormat, Pricing, TypedFormat } from './pricing';
import { Euros } from '../core/euros';
import { ALLERGENS } from './allergens';
import { ListedVariant } from './catalogue';
import { MarketPricesFacade } from '../market-prices/market-prices.facade';
import { DishMarketPrices } from '../market-prices/dish-market-price';
import { MarketScheduleFacade } from '../markets/market-schedule.facade';

type FormatModel = { id: string; name: string; price: string; description: string };
// Named because the model signal below is a linkedSignal whose computation returns its
// own previous value — inference has nothing to bite on without it.
type ItemModel = { name: string; price: string; description: string; variants: FormatModel[] };

@Component({
  selector: 'mm-add-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Card, FormField, CloudinaryUrlPipe, DismissOnOutsidePress, MoveButtons, PhotoButton, Spinner],
  styles: `
    .segment {
      flex: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      border: 1px solid transparent;
      border-radius: var(--radius-field);
      padding: 0.3rem 0.5rem;
      font-size: 0.875rem;
      font-weight: 700;
      background: transparent;
      color: var(--color-ink-soft);
      box-shadow: none;
    }
    .segment:hover:not(.active) {
      color: var(--color-ink);
    }
    .segment:active:not(.active) {
      background: var(--color-brand-soft);
    }
    .segment.active {
      background: var(--color-canvas);
      border-color: var(--color-brand);
      color: var(--color-ink);
      box-shadow: 0 0 5px var(--color-brand);
    }
    .add-format {
      width: 100%;
      background: transparent;
      color: var(--color-brand);
      border: 1px dashed var(--color-line-strong);
      box-shadow: none;
      border-radius: var(--radius-card);
      padding: 0.75rem;
      font-weight: 700;
    }
    .add-format:hover,
    .add-format:active {
      background: var(--color-surface-sunk);
    }
    .retire {
      background: transparent;
      color: var(--color-danger);
      border: 1px solid var(--color-danger);
      box-shadow: none;
    }
    .retire:hover,
    .retire:active {
      background: var(--color-danger-soft);
    }
    .retire-confirm {
      background: var(--color-danger);
      border: 1px solid var(--color-danger);
      color: white;
    }
    .retire-confirm:hover,
    .retire-confirm:active {
      background: var(--color-danger);
    }
    /* the row-scale twin of .retire-confirm — compact enough to sit in a format header
       without growing the row it replaces the arrows in */
    .format-confirm {
      background: var(--color-danger);
      border: 1px solid var(--color-danger);
      color: white;
      padding: 0.375rem 0.75rem;
    }
    .format-confirm:hover,
    .format-confirm:active {
      background: var(--color-danger);
    }
  `,
  template: `
    <mm-card>
      @if (loading()) {
        <div class="mx-auto grid h-32 place-items-center">
          <mm-spinner label="Chargement du plat…" />
        </div>
      } @else if (missing()) {
        <!-- Save only exists inside the branch that found the dish, so a cold refresh
             cannot render an empty form and write it back over the real one. -->
        <p class="text-sm text-ink-soft">Ce plat n'est plus à votre carte.</p>
        <a routerLink="/dashboard/catalogue" class="mt-4 inline-block font-bold text-brand no-underline">
          Retour au catalogue
        </a>
      } @else {
      <form novalidate (submit)="submit($event)">
        <div class="flex items-center justify-between">
          <h1 class="text-xl leading-tight">{{ isEditing ? 'Modifier le plat' : 'Nouveau plat' }}</h1>
          <a routerLink="/dashboard/catalogue" class="text-sm font-bold text-brand no-underline">Annuler</a>
        </div>

        <div class="mt-4 overflow-hidden rounded-card border border-dashed border-line-strong bg-surface-sunk text-center">
          @if (uploading()) {
            <div class="grid h-48 place-items-center">
              <mm-spinner label="Envoi de la photo…" />
            </div>
          } @else if (previewRef(); as ref) {
            <img [src]="ref | cloudinaryUrl: previewTransformation" alt="Photo du plat" class="h-48 w-full object-cover" />
          } @else {
            <div class="hatch grid h-48 place-items-center text-3xl text-brand">
              <i class="fa-solid fa-camera" aria-hidden="true"></i>
            </div>
          }
          <!-- Two buttons, not one: the camera stays a single tap away for a vendor standing at
               their stall, and the other is the only way to reach the photo roll. -->
          <div class="flex justify-center gap-2 p-3">
            <mm-photo-button camera [outlined]="!!previewRef()" [disabled]="uploading()" (picked)="uploadPhoto($event)">
              <i class="fa-solid fa-camera" aria-hidden="true"></i>
              {{ previewRef() ? 'Reprendre' : 'Prendre en photo' }}
            </mm-photo-button>
            <mm-photo-button outlined [disabled]="uploading()" (picked)="uploadPhoto($event)">
              <i class="fa-solid fa-images" aria-hidden="true"></i>
              Choisir une photo
            </mm-photo-button>
          </div>
          @if (tooLarge()) {
            <p role="alert" class="px-3 pb-3 text-xs text-danger">Cette photo est trop lourde. Choisissez-en une plus légère.</p>
          }
          @if (uploadError()) {
            <p role="alert" class="px-3 pb-3 text-xs text-danger">L'envoi de la photo a échoué. Réessayez.</p>
          }
          @if (waitFlagged()) {
            <p role="alert" class="px-3 pb-3 text-xs text-danger">Attendez la fin de l'envoi de la photo.</p>
          }
        </div>

        <div class="mt-5 space-y-4">
          <div>
            <label for="name" class="field-label">Nom du plat</label>
            <input
              id="name"
              type="text"
              class="mt-1"
              [formField]="fields.name"
              [attr.aria-invalid]="nameFlagged()"
              [attr.aria-describedby]="nameFlagged() ? 'name-error' : null"
              placeholder="ex. Parmentier de canard"
            />
            @if (nameFlagged()) {
              <p id="name-error" role="alert" class="mt-1 text-xs text-danger">Le nom du plat est requis.</p>
            }
          </div>
          <div>
            <label for="description" class="field-label">Description · optionnel</label>
            <textarea
              id="description"
              rows="5"
              class="mt-1"
              [formField]="fields.description"
              placeholder="ex. Confit de canard effiloché, purée de rattes au beurre."
            ></textarea>
          </div>
          <div class="flex gap-1 rounded-card bg-surface-sunk p-1">
            <button type="button" class="segment" [class.active]="mode() === 'single'" (click)="mode.set('single')">
              <i class="fa-solid fa-tag" aria-hidden="true"></i> Prix unique
            </button>
            <button type="button" class="segment" [class.active]="mode() === 'variants'" (click)="mode.set('variants')">
              <i class="fa-solid fa-list" aria-hidden="true"></i> Plusieurs formats
            </button>
          </div>

          @if (mode() === 'single') {
            <div>
              <label for="price" class="field-label">Prix</label>
              <div class="mt-1 flex items-center gap-2">
                <input
                  id="price"
                  type="text"
                  inputmode="decimal"
                  class="flex-1"
                  [formField]="fields.price"
                  [attr.aria-invalid]="priceFlagged()"
                  [attr.aria-describedby]="priceFlagged() ? 'price-error' : null"
                  placeholder="ex. 12,00"
                />
                <span class="text-sm text-muted">EUR</span>
              </div>
              @if (priceFlagged()) {
                <p id="price-error" role="alert" class="mt-1 text-xs text-danger">Indiquez un prix, par exemple 12,00.</p>
              }
            </div>
          } @else {
            <div>
              <p class="field-label">Formats</p>
              <div class="mt-2 space-y-4">
                @for (format of fields.variants; track $index) {
                  <div class="rounded-card border border-line bg-surface p-4">
                    <div class="mb-4 flex items-center gap-2">
                      <span class="grid size-7 shrink-0 place-items-center rounded-card bg-brand-soft text-sm font-bold text-ink">{{ $index + 1 }}</span>
                      <span class="min-w-0 flex-1 truncate font-bold text-ink">{{ format.name().value() }}</span>
                      <!-- Deleting a format throws away what the vendor typed into it, so it asks
                           first. The arrows stand down while it does: they make room for the wider
                           button, and reordering a row that is halfway to being deleted is not a
                           gesture worth honouring. -->
                      @if (confirmingFormat() === $index) {
                        <button
                          type="button"
                          class="format-confirm shrink-0"
                          mmDismissOnOutsidePress
                          (dismissed)="confirmingFormat.set(null)"
                          [attr.aria-label]="'Confirmer la suppression du format ' + ($index + 1)"
                          (click)="removeFormat($index)"
                        >
                          <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
                          Supprimer
                        </button>
                      } @else {
                        <mm-move-buttons
                          [label]="'le format ' + ($index + 1)"
                          [first]="$first"
                          [last]="$last"
                          (moveUp)="moveFormatUp($index)"
                          (moveDown)="moveFormatDown($index)"
                        />
                        <button
                          type="button"
                          class="icon-btn shrink-0"
                          [attr.aria-label]="'Supprimer le format ' + ($index + 1)"
                          [disabled]="fields.variants.length <= 2"
                          (click)="confirmingFormat.set($index)"
                        >
                          <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
                        </button>
                      }
                    </div>
                    <div class="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-3">
                      <label [attr.for]="'format-name-' + $index" class="field-label">Format</label>
                      <input
                        [id]="'format-name-' + $index"
                        type="text"
                        [formField]="format.name"
                        [attr.aria-invalid]="formatNameFlagged($index)"
                        [attr.aria-describedby]="formatNameFlagged($index) ? 'format-name-error-' + $index : null"
                        placeholder="ex. Petite"
                      />
                      @if (formatNameFlagged($index)) {
                        <p [id]="'format-name-error-' + $index" role="alert" class="col-start-2 -mt-2 text-xs text-danger">Le nom du format est requis.</p>
                      }

                      <label [attr.for]="'format-price-' + $index" class="field-label">Prix</label>
                      <div class="flex items-center gap-2">
                        <input
                          [id]="'format-price-' + $index"
                          type="text"
                          inputmode="decimal"
                          class="flex-1"
                          [formField]="format.price"
                          [attr.aria-invalid]="formatPriceFlagged($index)"
                          [attr.aria-describedby]="formatPriceFlagged($index) ? 'format-price-error-' + $index : null"
                          placeholder="ex. 9,50"
                        />
                        <span class="text-sm text-muted">EUR</span>
                      </div>
                      @if (formatPriceFlagged($index)) {
                        <p [id]="'format-price-error-' + $index" role="alert" class="col-start-2 -mt-2 text-xs text-danger">Indiquez un prix, par exemple 9,50.</p>
                      }

                      <label [attr.for]="'format-detail-' + $index" class="field-label pt-2">Détail<span class="block font-sans font-normal normal-case tracking-normal text-muted">optionnel</span></label>
                      <textarea [id]="'format-detail-' + $index" rows="2" [formField]="format.description" placeholder="ex. 250 g · pour une personne"></textarea>
                    </div>
                  </div>
                }
              </div>
              @if (duplicatesFlagged()) {
                <p role="alert" class="mt-2 text-xs text-danger">Donnez un nom différent à chaque format.</p>
              }
              <button type="button" class="add-format mt-4" (click)="addFormat()">
                <i class="fa-solid fa-plus" aria-hidden="true"></i> Ajouter un format
              </button>
            </div>
          }
        </div>

        <!-- One set for the whole dish, every format included (ALLERGENS-PLAN.md decision 1).
             "Aucun" is a box of its own: an untouched list declares nothing. -->
        <fieldset class="mt-6" [attr.aria-describedby]="allergensFlagged() ? 'allergens-error' : null">
          <legend class="field-label">Allergènes</legend>
          <p class="mt-1 text-xs text-muted">Cochez ceux que contient ce plat, tous formats confondus.</p>
          <div class="mt-2 grid grid-cols-1 sm:grid-cols-2">
            @for (allergen of allergenChoices; track allergen.code) {
              <label class="flex min-h-11 items-center gap-3 py-2.5 text-base leading-6 text-ink">
                <input
                  type="checkbox"
                  class="size-[1.375rem] shrink-0 accent-ink"
                  [checked]="allergens()?.includes(allergen.code) ?? false"
                  (change)="toggleAllergen(allergen.code)"
                />
                <span>{{ allergen.label }}</span>
              </label>
            }
          </div>
          <label class="mt-3 flex min-h-11 items-center gap-3 border-t border-line pt-3 text-base font-bold text-ink">
            <input type="checkbox" class="size-[1.375rem] shrink-0 accent-ink" [checked]="declaresNone()" (change)="toggleNone()" />
            <span>Aucun de ces 14 allergènes</span>
          </label>
          @if (allergensFlagged()) {
            <p id="allergens-error" role="alert" class="mt-1 text-xs text-danger">Cochez les allergènes du plat, ou « Aucun ».</p>
          }
        </fieldset>

        <button type="submit" class="mt-6 flex w-full max-w-xs mx-auto justify-center">
          {{ isEditing ? 'Enregistrer' : 'Ajouter à ma carte ✓' }}
        </button>

        <!-- Every button here is type="button": a stray Enter in the name field submits the
             form's default button, and none of these should be the one that answers it. -->
        @if (isEditing) {
          @if (confirmingRetire()) {
            <div class="mt-3 mx-auto w-full max-w-xs" mmDismissOnOutsidePress (dismissed)="confirmingRetire.set(false)">
              <p role="alert" class="text-center text-sm text-ink">Supprimer ce plat de votre carte ?</p>
              <div class="mt-2 flex gap-2">
                <button type="button" class="quiet flex-1" (click)="confirmingRetire.set(false)">Annuler</button>
                <button type="button" class="retire-confirm flex-1" (click)="retire()">
                  <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
                  Confirmer
                </button>
              </div>
            </div>
          } @else {
            <button type="button" class="retire mt-3 flex w-full max-w-xs mx-auto justify-center" (click)="confirmingRetire.set(true)">
              <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
              Supprimer
            </button>
          }
        }
      </form>
      }
      <dialog #priceLoss aria-labelledby="price-loss-heading" class="mx-auto mt-auto mb-0 w-full max-w-xl rounded-t-3xl bg-surface backdrop:bg-ink/40">
        <div class="flex flex-col gap-4 p-5 pb-8">
          <h2 id="price-loss-heading" class="text-2xl leading-8 text-ink">Ces tarifs ne s’appliqueront plus</h2>
          <p class="text-ink-soft">
            Vous avez renommé des formats qui ont leur propre prix sur certains marchés. Une fois enregistrés, ils y seront vendus au prix de la carte&nbsp;:
          </p>
          <ul class="flex list-disc flex-col gap-2 pl-5 text-ink">
            @for (rename of renamesLosingPrices(); track rename.formerName) {
              <li><strong>{{ rename.name }}</strong> (avant {{ rename.formerName }})&nbsp;: {{ rename.pricedAt.join(', ') }}</li>
            }
          </ul>
          <p class="text-ink-soft">Pour leur redonner un prix à part, passez par les <strong>Tarifs</strong> de chaque marché.</p>
          <div class="grid grid-cols-[1fr_2fr] gap-2">
            <button type="button" class="quiet" (click)="priceLoss.close()">Annuler</button>
            <button type="button" (click)="send()">Enregistrer quand même</button>
          </div>
        </div>
      </dialog>
    </mm-card>
  `,
})
export class AddItem {
  private readonly catalogue = inject(CatalogueFacade);
  private readonly prices = inject(MarketPricesFacade);
  private readonly schedules = inject(MarketScheduleFacade);
  private readonly route = inject(ActivatedRoute);
  private readonly priceLossSheet = viewChild.required<ElementRef<HTMLDialogElement>>('priceLoss');

  // The route decides which screen this is, not the store: a link naming a dish is an
  // edit even before the dish has arrived. Deciding it from store contents is what let a
  // cold refresh mint a new id, pick create-mode, and save a second copy of the dish.
  private readonly routeItemId = this.route.snapshot.paramMap.get('itemId');
  protected readonly isEditing = this.routeItemId !== null;
  private readonly newItemId = crypto.randomUUID();

  private readonly dish = computed(() =>
    this.routeItemId === null
      ? undefined
      : this.catalogue.items().find((dish) => dish.hasId(this.routeItemId as string)),
  );
  // A new dish has nothing to wait for; an edit link waits for the dish it names, and
  // says so if the catalogue settles without it.
  protected readonly loading = computed(() => this.isEditing && this.catalogue.loading());
  protected readonly missing = computed(() => this.isEditing && this.dish() === undefined);
  protected readonly itemId = computed(() => this.dish()?.itemId() ?? this.newItemId);

  protected readonly previewTransformation = ITEM_PHOTO_PREVIEW_TRANSFORMATION;
  protected readonly photoReference = this.catalogue.newPhotoReference;
  protected readonly previewRef = computed(() => this.photoReference() || this.dish()?.imageReference() || '');
  protected readonly uploading = this.catalogue.photoUploading;
  protected readonly uploadError = this.catalogue.photoError;
  protected readonly tooLarge = this.catalogue.photoTooLarge;

  // Re-seeds on the dish's identity, not on its contents. A linkedSignal recomputes
  // whenever its source's dependencies change — it does not compare source values — so
  // the identity check is made here against `previous.source`. Without it, a photo
  // finishing its upload patches the dish in the store and retypes the form under the
  // vendor.
  protected readonly mode = linkedSignal<Dish | undefined, 'single' | 'variants'>({
    source: () => this.dish(),
    computation: (dish, previous) =>
      previous && previous.source?.itemId() === dish?.itemId()
        ? previous.value
        : modeOf(dish),
  });
  // Annuler puts this back rather than leaving the screen, so backing out of a deletion
  // costs nothing the vendor typed.
  protected readonly confirmingRetire = signal(false);
  // Which format row is asking to be confirmed, by index. Every edit to the list clears it:
  // the index is only meaningful against the list it was taken from.
  protected readonly confirmingFormat = signal<number | null>(null);

  // Same identity guard as `mode`, for the same reason.
  private readonly model = linkedSignal<Dish | undefined, ItemModel>({
    source: () => this.dish(),
    computation: (dish, previous) =>
      previous && previous.source?.itemId() === dish?.itemId() ? previous.value : modelOf(dish),
  });

  // Every rule lives in the schema, so `fields().invalid()` is the whole answer and each
  // field carries its own error. Both modes' inputs stay in the model across a switch —
  // whatever was typed before is still there — so each mode's rules are applied only while
  // that mode is showing, or the hidden half would hold the form invalid.
  protected readonly fields = form(this.model, (path) => {
    required(path.name);
    applyWhen(
      path,
      () => this.mode() === 'single',
      (single) => {
        validate(single.price, ({ value }) => (Euros.parse(value()) === null ? { kind: 'price' } : undefined));
      },
    );
    applyWhen(
      path,
      () => this.mode() === 'variants',
      (formats) => {
        applyEach(formats.variants, (format) => {
          // Trimmed, not `required`: a name of spaces is a blank name on the storefront.
          validate(format.name, ({ value }) => (value().trim() === '' ? { kind: 'required' } : undefined));
          validate(format.price, ({ value }) => (Euros.parse(value()) === null ? { kind: 'price' } : undefined));
        });
        // On the list itself: uniqueness is a property of the set, not of any one row.
        validate(formats.variants, ({ value }) => {
          const names = value().map((format) => format.name.trim());
          return new Set(names).size === names.length ? undefined : { kind: 'duplicateFormat' };
        });
      },
    );
  });

  protected readonly allergenChoices = ALLERGENS;
  // Null until declared. Same identity guard as `model`: a store update for the same dish
  // must not untick what the vendor ticked.
  protected readonly allergens = linkedSignal<Dish | undefined, string[] | null>({
    source: () => this.dish(),
    computation: (dish, previous) =>
      previous && previous.source?.itemId() === dish?.itemId() ? previous.value : (dish?.allergens() ?? null),
  });
  protected readonly declaresNone = computed(() => this.allergens()?.length === 0);

  private readonly attempt = new Attempt<{ dish: ItemModel; allergens: string[] | null; uploading: boolean }>();

  protected readonly nameFlagged = computed(() => this.attempt.flags(this.fields.name(), (tried) => tried.dish.name));
  protected readonly priceFlagged = computed(() => this.attempt.flags(this.fields.price(), (tried) => tried.dish.price));

  protected readonly allergensFlagged = computed(
    () => this.allergens() === null && this.attempt.matches(this.allergens(), (tried) => tried.allergens),
  );

  protected readonly duplicatesFlagged = computed(
    () => this.attempt.made() && this.fields.variants().errors().some((error) => error.kind === 'duplicateFormat'),
  );

  protected readonly waitFlagged = computed(() => this.uploading() && this.attempt.matches(true, (tried) => tried.uploading));

  constructor() {
    this.catalogue.beginItem();
    // Warm-only in the facade. No guard does this for the screen any more.
    this.catalogue.load();
    if (this.isEditing) {
      this.prices.load();
      this.schedules.load();
    }
  }

  protected readonly renamesLosingPrices = computed(() => {
    const dish = this.dish();
    if (!dish || this.mode() !== 'variants') {
      return [];
    }
    const formerNames = new Map(dish.variants().map((variant) => [variant.id, variant.name]));
    return this.fields()
      .value()
      .variants.filter((row) => formerNames.has(row.id) && formerNames.get(row.id) !== row.name.trim())
      .map((row) => ({ name: row.name.trim(), formerName: formerNames.get(row.id) ?? '' }))
      .map((rename) => ({ ...rename, pricedAt: this.marketsPricing(dish, rename.formerName) }))
      .filter((rename) => rename.pricedAt.length > 0);
  });

  private marketsPricing(dish: Dish, variantName: string): string[] {
    const markets = new Map(this.schedules.schedules().map((schedule) => [schedule.marketId, schedule.market.name]));
    return [...markets]
      .filter(([marketId]) => DishMarketPrices.read(this.prices.pricesFor(marketId)()[dish.itemId()]).forVariant(variantName) !== undefined)
      .map(([, name]) => name);
  }

  protected formatNameFlagged(index: number): boolean {
    return this.attempt.flags(this.fields.variants[index].name(), (tried) => tried.dish.variants[index]?.name);
  }

  protected formatPriceFlagged(index: number): boolean {
    return this.attempt.flags(this.fields.variants[index].price(), (tried) => tried.dish.variants[index]?.price);
  }

  protected addFormat(): void {
    this.confirmingFormat.set(null);
    this.model.update((m) => ({ ...m, variants: [...m.variants, emptyFormat()] }));
  }

  protected removeFormat(index: number): void {
    this.confirmingFormat.set(null);
    this.model.update((m) => ({ ...m, variants: m.variants.filter((_, i) => i !== index) }));
  }

  protected moveFormatUp(index: number): void {
    this.confirmingFormat.set(null);
    this.model.update((m) => ({ ...m, variants: new Arrangement(m.variants).movedUp(index) }));
  }

  protected moveFormatDown(index: number): void {
    this.confirmingFormat.set(null);
    this.model.update((m) => ({ ...m, variants: new Arrangement(m.variants).movedDown(index) }));
  }

  // Kept in the regulation's order whatever order they are ticked in. Unticking the last one
  // leaves the dish undeclared rather than declaring it free of the 14.
  protected toggleAllergen(code: string): void {
    const ticked = this.allergens() ?? [];
    const next = ticked.includes(code) ? ticked.filter((c) => c !== code) : [...ticked, code];
    this.allergens.set(next.length ? ALLERGENS.map((a) => a.code).filter((c) => next.includes(c)) : null);
  }

  protected toggleNone(): void {
    this.allergens.set(this.declaresNone() ? null : []);
  }

  protected uploadPhoto(photo: File): void {
    this.catalogue.uploadItemPhoto(this.itemId(), photo);
  }

  protected retire(): void {
    this.catalogue.retireItem(this.itemId());
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.attempt.record({ dish: this.fields().value(), allergens: this.allergens(), uploading: this.uploading() });
    if (this.uploading() || this.fields().invalid()) {
      return;
    }
    if (this.allergens() === null) {
      return;
    }
    if (this.renamesLosingPrices().length) {
      this.priceLossSheet().nativeElement.showModal();
      return;
    }
    this.send();
  }

  protected send(): void {
    const allergens = this.allergens() ?? [];
    const pricing = this.typedPricing();
    const { name, description } = this.fields().value();
    const details = { itemId: this.itemId(), name, description, allergens, ...pricing.value() };
    if (this.isEditing) {
      this.catalogue.reviseItem(details);
    } else {
      this.catalogue.addItem({ ...details, imageReference: this.photoReference() || undefined });
    }
  }

  // What the half of the form on show prices the dish at, once its schema holds it valid.
  private typedPricing(): Pricing {
    const { price, variants } = this.fields().value();
    return this.mode() === 'single'
      ? Pricing.flat(Euros.fromTyped(price))
      : Pricing.byVariant(variants.map((row) => new NamedFormat(row.id, row.name, row.description, Euros.fromTyped(row.price))));
  }
}

function emptyFormat(): FormatModel {
  return { id: crypto.randomUUID(), name: '', price: '', description: '' };
}

function rowOf(variant: ListedVariant): FormatModel {
  return { id: variant.id, name: variant.name, description: variant.description, price: Euros.ofCents(variant.price).asTyped() };
}

function typedFormatsOf(dish: Dish | undefined): TypedFormat[] {
  return dish?.pricing().formats().map((format) => format.asTyped()) ?? [];
}

function modeOf(dish: Dish | undefined): 'single' | 'variants' {
  return typedFormatsOf(dish).length > 1 ? 'variants' : 'single';
}

function modelOf(dish: Dish | undefined): ItemModel {
  const formats = typedFormatsOf(dish);
  const [own] = formats;
  const named = formats.length > 1;
  return {
    name: dish?.name() ?? '',
    price: named ? '' : (own?.price ?? ''),
    description: dish?.description() ?? '',
    variants: named ? (dish?.variants() ?? []).map(rowOf) : [emptyFormat(), emptyFormat()],
  };
}
