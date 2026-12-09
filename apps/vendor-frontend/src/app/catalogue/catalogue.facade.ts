import { Signal } from '@angular/core';
import { ItemRevision, NewItem, VatRates } from './catalogue';
import { Dish } from './dish';
import { Feed } from '../core/feeds';

export abstract class CatalogueFacade implements Feed {
  abstract readonly items: Signal<Dish[]>;
  abstract readonly loading: Signal<boolean>;
  abstract readonly failed: Signal<boolean>;
  abstract readonly photoUploading: Signal<boolean>;
  abstract readonly photoError: Signal<boolean>;
  abstract readonly photoTooLarge: Signal<boolean>;
  abstract readonly newPhotoReference: Signal<string>;
  abstract readonly vatRates: Signal<VatRates | undefined>;

  abstract load(): void;
  abstract beginItem(): void;
  abstract uploadItemPhoto(itemId: string, file: File): void;
  abstract addItem(item: NewItem): void;
  abstract reviseItem(revision: ItemRevision): void;
  abstract changeItemPhoto(itemId: string, imageReference: string): void;
  abstract reorderItems(itemIds: string[]): void;
  abstract setVatRates(rates: VatRates): void;
  abstract retireItem(itemId: string): void;
}
