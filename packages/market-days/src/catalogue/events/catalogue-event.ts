import { ItemAddedToCatalogue } from './item-added-to-catalogue';
import { ItemRetired } from './item-retired';
import { ItemRevised } from './item-revised';
import { ItemPhotoChanged } from './item-photo-changed';
import { ItemsReordered } from './items-reordered';
import { VatRatesSet } from './vat-rates-set';

export type CatalogueEvent = |
  ItemAddedToCatalogue |
  ItemRetired |
  ItemRevised |
  ItemPhotoChanged |
  ItemsReordered |
  VatRatesSet;
