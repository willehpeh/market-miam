import { inject, Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { CatalogueFacade } from './catalogue.facade';
import { ItemRevision, NewItem, VatRates } from './catalogue';
import { catalogueFeature, selectDishes, selectVatRates } from './state/catalogue.state';
import {
  AddItem, BeginItem,
  ChangeItemPhoto, LoadCatalogue,
  ReorderItems,
  RetireItem,
  ReviseItem,
  SetVatRates,
  UploadItemPhoto
} from './state/catalogue.actions';

@Injectable()
export class StoreCatalogueFacade implements CatalogueFacade {
  private readonly store = inject(Store);

  readonly items = this.store.selectSignal(selectDishes);
  readonly loading = this.store.selectSignal(catalogueFeature.selectLoading);
  readonly failed = this.store.selectSignal(catalogueFeature.selectFailed);
  private readonly fresh = this.store.selectSignal(catalogueFeature.selectFresh);
  readonly photoUploading = this.store.selectSignal(catalogueFeature.selectPhotoUploading);
  readonly photoError = this.store.selectSignal(catalogueFeature.selectPhotoError);
  readonly photoTooLarge = this.store.selectSignal(catalogueFeature.selectPhotoTooLarge);
  readonly newPhotoReference = this.store.selectSignal(catalogueFeature.selectNewPhotoReference);
  readonly vatRates = this.store.selectSignal(selectVatRates);

  // Only a stale cache refetches: a re-GET would put a projection that lags the response
  // back over an optimistic patch. Emptiness is a real answer — a brand-new vendor has no
  // items — so the flag, not the list length.
  load(): void {
    if (!this.fresh()) {
      this.store.dispatch(LoadCatalogue());
    }
  }

  beginItem(): void {
    this.store.dispatch(BeginItem());
  }

  uploadItemPhoto(itemId: string, file: File): void {
    this.store.dispatch(UploadItemPhoto({ itemId, file }));
  }

  addItem(item: NewItem): void {
    this.store.dispatch(AddItem(item));
  }

  reviseItem(revision: ItemRevision): void {
    this.store.dispatch(ReviseItem(revision));
  }

  changeItemPhoto(itemId: string, imageReference: string): void {
    this.store.dispatch(ChangeItemPhoto({ itemId, imageReference }));
  }

  reorderItems(itemIds: string[]): void {
    this.store.dispatch(ReorderItems({ itemIds }));
  }

  setVatRates(rates: VatRates): void {
    this.store.dispatch(SetVatRates({ rates }));
  }

  retireItem(itemId: string): void {
    this.store.dispatch(RetireItem({ itemId }));
  }
}
