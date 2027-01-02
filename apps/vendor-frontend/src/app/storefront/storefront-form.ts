import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { form, FormField, required } from '@angular/forms/signals';
import { COVER_PHOTO_PREVIEW_TRANSFORMATION } from '@market-miam/common';
import { StorefrontFacade } from './storefront.facade';
import { CloudinaryUrlPipe } from '../core/cloudinary-url.pipe';
import { Card } from '../core/card';
import { PhotoButton } from '../core/photo-button';
import { Spinner } from '../core/spinner';
import { Attempt } from '../core/attempt';

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

@Component({
  selector: 'mm-storefront-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Card, FormField, CloudinaryUrlPipe, PhotoButton, Spinner],
  template: `
    <mm-card back="/dashboard">
      @if (loading()) {
        <div class="mx-auto grid h-32 place-items-center">
          <mm-spinner label="Chargement de votre vitrine…" />
        </div>
      } @else if (failed()) {
        <p class="text-sm text-ink-soft">Votre vitrine n'a pas pu être chargée.</p>
        <button type="button" class="mt-4" (click)="load()">Réessayer</button>
      } @else {
        <form novalidate (submit)="submit($event)">
          <h1 class="text-xl leading-tight">Présentez votre stand</h1>
          <p class="mt-2 text-sm text-ink-soft">C'est ce que vos clients voient en premier.</p>

          <div class="mt-5 rounded-card border border-dashed border-line-strong bg-surface-sunk p-4 text-center">
            @if (uploading()) {
              <div class="mx-auto grid h-32 place-items-center">
                <mm-spinner label="Envoi de la photo…" />
              </div>
            } @else if (view()?.imageReference; as ref) {
              <img
                [src]="ref | cloudinaryUrl: previewTransformation"
                alt="Photo de votre stand"
                class="mx-auto h-32 w-full max-w-xs rounded-card object-cover"
              />
            } @else {
              <div class="mx-auto grid size-11 place-items-center rounded-full bg-brand-soft text-lg text-brand">
                <i class="fa-solid fa-camera" aria-hidden="true"></i>
              </div>
            }
            <p class="mt-2 font-bold text-ink">Image de votre stand</p>
            <p class="text-sm text-muted">Une photo de votre activité ou votre logo</p>
            <div class="mt-3 flex justify-center gap-2">
              <mm-photo-button [outlined]="!!view()?.imageReference" [disabled]="uploading()" (picked)="uploadPhoto($event)">
                {{ view()?.imageReference ? 'Changer la photo' : 'Ajouter image' }}
              </mm-photo-button>
            </div>
            @if (tooLarge()) {
              <p role="alert" class="mt-2 text-xs text-danger">La photo dépasse 10 Mo. Choisissez-en une plus légère.</p>
            }
            @if (uploadError()) {
              <p role="alert" class="mt-2 text-xs text-danger">L'envoi de la photo a échoué. Réessayez.</p>
            }
          </div>

          <div class="mt-5 space-y-4">
            <div>
              <label for="name" class="field-label">Nom du stand</label>
              <input
                id="name"
                type="text"
                class="mt-1"
                [formField]="fields.name"
                [attr.aria-invalid]="nameFlagged()"
                [attr.aria-describedby]="nameFlagged() ? 'name-error' : null"
                placeholder="ex. La Table de Margaux"
              />
              @if (nameFlagged()) {
                <p id="name-error" role="alert" class="mt-1 text-xs text-danger">Le nom du stand est requis.</p>
              }
            </div>
            <div>
              <label for="description" class="field-label">Description · optionnel</label>
              <textarea
                id="description"
                rows="4"
                class="mt-1"
                [formField]="fields.description"
                placeholder="ex. Cuisine de marché mijotée maison, à base de produits locaux et de saison. Plats à emporter et sur commande."
              ></textarea>
            </div>
            <div>
              <label for="phone" class="field-label">Téléphone · optionnel</label>
              <input id="phone" type="tel" class="mt-1" [formField]="fields.phone" placeholder="ex. 06 12 34 56 78" />
            </div>
          </div>

          <button type="submit" class="mt-6 flex w-full max-w-xs mx-auto justify-center">Enregistrer</button>
        </form>
      }
    </mm-card>

    @if (saved()) {
      <div role="status" class="fixed inset-0 m-auto h-fit w-fit rounded-card bg-surface p-6 text-center shadow-frame">
        <div aria-hidden="true" class="mx-auto grid size-11 place-items-center rounded-full bg-brand-soft text-lg">✓
        </div>
        <p class="mt-3 font-bold text-ink">Informations sauvegardées</p>
      </div>
    }
  `,
})
export class StorefrontForm {
  private readonly storefront = inject(StorefrontFacade);

  protected readonly view = this.storefront.view;
  protected readonly previewTransformation = COVER_PHOTO_PREVIEW_TRANSFORMATION;
  protected readonly saved = this.storefront.saved;
  protected readonly uploading = this.storefront.coverPhotoUploading;
  protected readonly uploadError = this.storefront.coverPhotoError;
  protected readonly tooLarge = signal(false);
  protected readonly loading = this.storefront.loading;
  protected readonly failed = this.storefront.failed;

  constructor() {
    this.load();
  }

  protected load(): void {
    this.storefront.load();
  }

  private readonly model = linkedSignal(() => {
    const view = this.storefront.view();
    return {
      name: view?.name ?? '',
      description: view?.description ?? '',
      phone: view?.phone ?? '',
    };
  });

  protected readonly fields = form(this.model, (path) => {
    required(path.name);
  });

  private readonly attempt = new Attempt<{ name: string }>();

  protected readonly nameFlagged = computed(() => this.attempt.flags(this.fields.name(), (tried) => tried.name));

  protected uploadPhoto(photo: File): void {
    if (photo.size > MAX_PHOTO_BYTES) {
      this.tooLarge.set(true);
      return;
    }
    this.tooLarge.set(false);
    this.storefront.uploadCoverPhoto(photo);
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.attempt.record(this.fields().value());
    if (this.fields().invalid()) {
      return;
    }
    const { name, description, phone } = this.fields().value();
    this.storefront.save(name, description, phone);
  }
}
