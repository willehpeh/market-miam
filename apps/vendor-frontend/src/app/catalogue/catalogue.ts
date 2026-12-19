import { Observable } from 'rxjs';
import { SignedUpload } from '../storefront/signed-upload';

export interface VariantView {
  id?: string;
  name: string;
  description: string;
  price: number;
}

export type ListedVariant = VariantView & { id: string };

export interface CatalogueItemView {
  itemId: string;
  name: string;
  description: string;
  price?: number;
  imageReference: string;
  variants?: VariantView[];
  // Codes of the 14. Null for a dish added before allergens existed: undeclared, not "none".
  allergens: string[] | null;
  vatBasisPoints?: number;
}

export interface CatalogueView {
  items: CatalogueItemView[];
  usualVatBasisPoints?: number;
}

export interface NewItem {
  itemId: string;
  name: string;
  description: string;
  price?: number;
  imageReference?: string;
  variants?: VariantView[];
  allergens: string[];
}

export interface ItemRevision {
  itemId: string;
  name: string;
  description: string;
  price?: number;
  variants?: VariantView[];
  allergens: string[];
}

export interface VatRates {
  usualVatBasisPoints: number;
  dishVatBasisPoints: Record<string, number>;
}

export abstract class Catalogue {
  abstract list(): Observable<CatalogueView>;
  abstract photoSignature(itemId: string): Observable<SignedUpload>;
  abstract add(item: NewItem): Observable<void>;
  abstract revise(revision: ItemRevision): Observable<void>;
  abstract changePhoto(itemId: string, imageReference: string): Observable<void>;
  abstract reorder(itemIds: string[]): Observable<void>;
  abstract setVatRates(rates: VatRates): Observable<void>;
  abstract retire(itemId: string): Observable<void>;
}
