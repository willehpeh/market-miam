import { createFeature, createReducer, createSelector, on } from '@ngrx/store';
import { CatalogueItemView, VatRates } from '../catalogue';
import { Dish } from '../dish';
import {
  AddItemSuccess,
  BeginItem,
  ChangeItemPhotoSuccess,
  LoadCatalogue,
  LoadCatalogueFailure,
  LoadCatalogueSuccess,
  ReorderItemsSuccess,
  RetireItemSuccess,
  ReviseItemSuccess,
  SetVatRatesSuccess,
  UploadItemPhoto,
  UploadItemPhotoFailure,
  UploadItemPhotoSuccess,
  UploadItemPhotoTooLarge
} from './catalogue.actions';

export interface CatalogueState {
  loading: boolean;
  failed: boolean;
  fresh: boolean;
  items: CatalogueItemView[];
  usualVatBasisPoints: number | null;
  photoUploading: boolean;
  photoError: boolean;
  photoTooLarge: boolean;
  newPhotoReference: string;
}

export const initialState: CatalogueState = {
  loading: false,
  failed: false,
  fresh: false,
  items: [],
  usualVatBasisPoints: null,
  photoUploading: false,
  photoError: false,
  photoTooLarge: false,
  newPhotoReference: '',
};

export const catalogueFeature = createFeature({
  name: 'catalogue',
  reducer: createReducer<CatalogueState>(
    initialState,
    on(LoadCatalogue, (state): CatalogueState => ({ ...state, loading: true, failed: false })),
    on(LoadCatalogueSuccess, (state, { items, usualVatBasisPoints }): CatalogueState => ({ ...state, loading: false, fresh: true, items, usualVatBasisPoints: usualVatBasisPoints ?? null })),
    // A failed load leaves the cache stale on purpose: the next screen visit retries.
    on(LoadCatalogueFailure, (state): CatalogueState => ({ ...state, loading: false, failed: true })),
    on(BeginItem, (state): CatalogueState => ({ ...state, photoUploading: false, photoError: false, photoTooLarge: false, newPhotoReference: '' })),
    on(UploadItemPhoto, (state): CatalogueState => ({ ...state, photoUploading: true, photoError: false, photoTooLarge: false })),
    on(UploadItemPhotoSuccess, (state, { imageReference }): CatalogueState => ({
      ...state,
      photoUploading: false,
      newPhotoReference: imageReference,
    })),
    on(UploadItemPhotoFailure, (state): CatalogueState => ({ ...state, photoUploading: false, photoError: true })),
    on(UploadItemPhotoTooLarge, (state): CatalogueState => ({ ...state, photoUploading: false, photoTooLarge: true })),
    // Optimistic: append on success so the list shows the item without waiting for the
    // projection to catch up (CatalogueList loads only when empty).
    // fresh too: the add screen is deep-linkable, so the append can land on a cold store,
    // and the appended copy is newer than the projection — a follow-up GET could only
    // clobber it.
    on(AddItemSuccess, (state, { item }): CatalogueState => ({ ...state, fresh: true, items: [...state.items, item], newPhotoReference: '' })),
    // Optimistic: merge the revised fields by id on success, preserving the item's other fields (image).
    on(ReviseItemSuccess, (state, { itemId, name, description, price, variants, allergens }): CatalogueState => ({
      ...state,
      items: state.items.map(item => item.itemId === itemId ? { ...item, name, description, price, variants, allergens } : item),
    })),
    // The reorder screen keeps the vendor's order on its own until it saves, so a failure
    // leaves the stored order untouched rather than wrong.
    on(ReorderItemsSuccess, (state, { itemIds }): CatalogueState => ({
      ...state,
      items: itemIds.flatMap(itemId => state.items.find(item => item.itemId === itemId) ?? []),
    })),
    // A failure leaves the item where it was and the vendor on the form.
    // Optimistic: drop it on success so the list is right without waiting for the projection.
    on(RetireItemSuccess, (state, { itemId }): CatalogueState => ({
      ...state,
      items: state.items.filter(item => item.itemId !== itemId),
    })),
    on(SetVatRatesSuccess, (state, { rates }): CatalogueState => ({
      ...state,
      usualVatBasisPoints: rates.usualVatBasisPoints,
      items: state.items.map(item => ({ ...item, vatBasisPoints: rates.dishVatBasisPoints[item.itemId] })),
    })),
    on(ChangeItemPhotoSuccess, (state, { itemId, imageReference }): CatalogueState => ({
      ...state,
      items: state.items.map(item => item.itemId === itemId ? { ...item, imageReference } : item),
    })),
  ),
});

// Plain views in the store, dishes out of it.
export const selectDishes = createSelector(catalogueFeature.selectItems, (items) => items.map((item) => new Dish(item)));

export const selectVatRates = createSelector(
  catalogueFeature.selectUsualVatBasisPoints,
  catalogueFeature.selectItems,
  (usualVatBasisPoints, items): VatRates | undefined => usualVatBasisPoints === null ? undefined : {
    usualVatBasisPoints,
    dishVatBasisPoints: Object.fromEntries(items.flatMap(({ itemId, vatBasisPoints }) => vatBasisPoints === undefined ? [] : [[itemId, vatBasisPoints]])),
  },
);
