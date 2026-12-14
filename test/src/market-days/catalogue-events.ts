import { ItemAddedToCatalogue, ItemPhotoChanged, ItemRetired, ItemRevised, ItemsReordered, VatRatesSet } from '@market-miam/market-days';

// The events a catalogue spec seeds as its Given, typed against the domain's event types
// (see market-day-events.ts for the stance). Defaults match TestAddItemToCatalogue.simple():
// vendor-id's catalogue, item-id, a flat price of 500. Seed them on `catalogueStream(vendorId)`.
export const catalogueStream = (vendorId = 'vendor-id'): string => `catalogue-${vendorId}`;

type Item = ItemAddedToCatalogue['payload'];

export const itemAdded = (itemId = 'item-id', overrides: Partial<Item> = {}): ItemAddedToCatalogue => ({
  type: 'ItemAddedToCatalogue',
  payload: {
    itemId,
    name: 'Item Name',
    description: 'Item Description',
    price: 500,
    imageReference: 'market-miam/items/item-photo',
    allergens: ['gluten', 'milk'],
    ...overrides,
  },
  version: 1,
});

// A dish sold variant by variant, Petite and Grande, each with its ID.
export const dishWithVariantsAdded = (itemId = 'pizza'): ItemAddedToCatalogue => itemAdded(itemId, { price: undefined, variants: [
  { id: 'petite-id', name: 'Petite', description: '', price: 900 },
  { id: 'grande-id', name: 'Grande', description: '', price: 1200 },
] });

export const itemRevised = (itemId = 'item-id', overrides: Partial<ItemRevised['payload']> = {}): ItemRevised => ({
  type: 'ItemRevised',
  payload: { itemId, name: 'Item Name', description: 'Item Description', price: 500, allergens: ['gluten', 'milk'], ...overrides },
  version: 1,
});

export const itemPhotoChanged = (itemId = 'item-id', imageReference = 'market-miam/items/new-photo'): ItemPhotoChanged =>
  ({ type: 'ItemPhotoChanged', payload: { itemId, imageReference }, version: 1 });

export const itemRetired = (itemId = 'item-id'): ItemRetired =>
  ({ type: 'ItemRetired', payload: { itemId }, version: 1 });

export const itemsReordered = (...itemIds: string[]): ItemsReordered =>
  ({ type: 'ItemsReordered', payload: { itemIds }, version: 1 });

export const vatRatesSet = (usualVatBasisPoints: number, dishVatBasisPoints: Record<string, number> = {}): VatRatesSet =>
  ({ type: 'VatRatesSet', payload: { usualVatBasisPoints, dishVatBasisPoints }, version: 1 });
