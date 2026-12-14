import {
  AddItemToCatalogue,
  AddItemToCatalogueHandler,
  DuplicateVariantNameError,
  InvalidPriceError,
  InvalidItemPricingError,
  ItemAddedToCatalogue,
  ItemAlreadyInCatalogueError,
  TooFewVariantsError,
  UnknownAllergenError,
  VariantInput,
  Catalogues,
} from '@market-miam/market-days';
import { EmptyValueError } from '@market-miam/common';
import { InMemoryEventStore } from '@market-miam/event-sourcing';
import { VendorScopedEvents } from '@market-miam/shared-kernel';
import { TestAddItemToCatalogue } from './test-data';

class DuplicateVariantIdError extends Error {}

describe('Add Item To Catalogue', () => {
  let store: InMemoryEventStore;
  let handler: AddItemToCatalogueHandler;
  let catalogues: Catalogues;

  beforeEach(() => {
    store = new InMemoryEventStore();
    catalogues = new Catalogues(new VendorScopedEvents(store));
    handler = new AddItemToCatalogueHandler(catalogues);
  });

  it('should add the item to the catalogue', async () => {
    const command = TestAddItemToCatalogue.simple();

    await handler.execute(command);

    const expectedEvent: ItemAddedToCatalogue = {
      type: 'ItemAddedToCatalogue',
      payload: {
        itemId: command.itemId,
        name: command.name,
        description: command.description,
        price: command.price,
        imageReference: command.imageReference,
        allergens: ['gluten', 'milk'],
      },
      version: 1,
    };
    expect(store.newEvents()).toEqual([expect.objectContaining(expectedEvent)]);
  });

  it('adds an item with variants and no item-level price', async () => {
    const command = TestAddItemToCatalogue.withVariants([
      { id: 'small-id', name: 'Small', description: '', price: 800 },
      { id: 'large-id', name: 'Large', description: 'extra hungry', price: 1200 },
    ]);

    await handler.execute(command);

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        type: 'ItemAddedToCatalogue',
        version: 1,
        payload: {
          itemId: command.itemId,
          name: command.name,
          description: command.description,
          variants: [
            { id: 'small-id', name: 'Small', description: '', price: 800 },
            { id: 'large-id', name: 'Large', description: 'extra hungry', price: 1200 },
          ],
          imageReference: command.imageReference,
          allergens: ['gluten', 'milk'],
        },
      }),
    ]);
  });

  it("records each variant's ID", async () => {
    const variants = [
      { id: 'small-id', name: 'Small', description: '', price: 800 },
      { id: 'large-id', name: 'Large', description: 'extra hungry', price: 1200 },
    ];

    await handler.execute(TestAddItemToCatalogue.withVariants(variants));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({ payload: expect.objectContaining({ variants }) }),
    ]);
  });

  it('a variant added without an ID takes its name', async () => {
    await handler.execute(TestAddItemToCatalogue.withVariants([
      { name: 'Small', description: '', price: 800 },
      { id: 'large-id', name: 'Large', description: 'extra hungry', price: 1200 },
    ]));

    expect(store.newEvents()).toEqual([
      expect.objectContaining({
        payload: expect.objectContaining({
          variants: [
            { id: 'Small', name: 'Small', description: '', price: 800 },
            { id: 'large-id', name: 'Large', description: 'extra hungry', price: 1200 },
          ],
        }),
      }),
    ]);
  });

  describe('allergens (INCO 1169/2011)', () => {
    it('records an empty declaration as none of the 14', async () => {
      await handler.execute(TestAddItemToCatalogue.with({ allergens: [] }));

      expect(store.newEvents()).toEqual([
        expect.objectContaining({ type: 'ItemAddedToCatalogue', payload: expect.objectContaining({ allergens: [] }) }),
      ]);
    });

    // Stable whatever order the boxes were ticked in, so a re-save that ticks the same ones
    // in another order is not a revision.
    it("records each allergen once, in the regulation's order", async () => {
      await handler.execute(TestAddItemToCatalogue.with({ allergens: ['sulphites', 'milk', 'gluten', 'milk'] }));

      expect(store.newEvents()).toEqual([
        expect.objectContaining({ payload: expect.objectContaining({ allergens: ['gluten', 'milk', 'sulphites'] }) }),
      ]);
    });

    it('rejects an allergen outside the 14 of the regulation', async () => {
      await expect(handler.execute(TestAddItemToCatalogue.with({ allergens: ['gluten', 'avocado'] })))
        .rejects.toThrow(UnknownAllergenError);

      expect(store.newEvents()).toEqual([]);
    });
  });

  it.each([
    { when: 'no variants', variants: [] as VariantInput[] },
    { when: 'a single variant', variants: [{ name: 'Only', description: '', price: 800 }] },
  ])('rejects a variant item with $when', async ({ variants }) => {
    await expect(
      handler.execute(TestAddItemToCatalogue.withVariants(variants))
    ).rejects.toThrow(TooFewVariantsError);

    expect(store.newEvents()).toEqual([]);
  });

  it('rejects a variant item with duplicate variant names', async () => {
    const command = TestAddItemToCatalogue.withVariants([
      { name: 'Large', description: '', price: 800 },
      { name: 'Large', description: 'the other large', price: 1200 },
    ]);

    await expect(handler.execute(command)).rejects.toThrow(DuplicateVariantNameError);
    expect(store.newEvents()).toEqual([]);
  });

  it('rejects a variant item with two variants of one ID', async () => {
    const command = TestAddItemToCatalogue.withVariants([
      { id: 'one-id', name: 'Small', description: '', price: 800 },
      { id: 'one-id', name: 'Large', description: '', price: 1200 },
    ]);

    await expect(handler.execute(command)).rejects.toThrow(DuplicateVariantIdError);
    expect(store.newEvents()).toEqual([]);
  });

  describe('rejects an invalid pricing shape', () => {
    it('rejects an item with both a price and variants', async () => {
      const command = new AddItemToCatalogue({
        itemId: 'item-id',
        vendorId: 'vendor-id',
        name: 'Item Name',
        description: '',
        price: 500,
        variants: [
          { name: 'Small', description: '', price: 800 },
          { name: 'Large', description: '', price: 1200 },
        ],
        allergens: [],
      });

      await expect(handler.execute(command)).rejects.toThrow(InvalidItemPricingError);
      expect(store.newEvents()).toEqual([]);
    });

    it('rejects an item with neither a price nor variants', async () => {
      const command = new AddItemToCatalogue({
        itemId: 'item-id',
        vendorId: 'vendor-id',
        name: 'Item Name',
        description: '',
        allergens: [],
      });

      await expect(handler.execute(command)).rejects.toThrow(InvalidItemPricingError);
      expect(store.newEvents()).toEqual([]);
    });
  });

  it('should allow free items', async () => {
    await handler.execute(TestAddItemToCatalogue.with({ price: 0 }));

    expect(store.newEvents()).toHaveLength(1);
    expect(store.newEvents()[0].payload['price']).toBe(0);
  });

  it('should allow an empty description', async () => {
    await handler.execute(TestAddItemToCatalogue.with({ description: '' }));

    expect(store.newEvents()).toHaveLength(1);
    expect(store.newEvents()[0].payload['description']).toBe('');
  });

  it('should allow an item with no image', async () => {
    await handler.execute(TestAddItemToCatalogue.with({ imageReference: '' }));

    expect(store.newEvents()).toHaveLength(1);
    expect(store.newEvents()[0].payload['imageReference']).toBeUndefined();
  });

  it('should add a new item to an existing catalogue', async () => {
    await handler.execute(TestAddItemToCatalogue.simple());
    await handler.execute(TestAddItemToCatalogue.with({ itemId: 'another-item-id', name: 'new-name' }));

    expect(store.newEvents()).toHaveLength(2);
    expect(store.newEvents()[1].payload['name']).toBe('new-name');
  });

  it('should reject adding an item whose ID is already in the catalogue', async () => {
    await handler.execute(TestAddItemToCatalogue.simple());

    await expect(
      handler.execute(TestAddItemToCatalogue.with({ name: 'different-name' }))
    ).rejects.toThrow(ItemAlreadyInCatalogueError);

    expect(store.newEvents()).toHaveLength(1);
  });

  describe('rejects invalid input', () => {
    it.each([
      '',
      '   ',
    ])('should reject an empty item ID: "%s"', async (itemId) => {
      await expect(handler.execute(TestAddItemToCatalogue.with({ itemId }))).rejects.toThrow(EmptyValueError);
      expect(store.newEvents()).toEqual([]);
    });

    it.each([
      '',
      '   ',
    ])('rejects an empty variant ID: "%s"', async (id) => {
      const command = TestAddItemToCatalogue.withVariants([
        { id, name: 'Small', description: '', price: 800 },
        { id: 'large-id', name: 'Large', description: '', price: 1200 },
      ]);

      await expect(handler.execute(command)).rejects.toThrow(EmptyValueError);
      expect(store.newEvents()).toEqual([]);
    });

    it.each([
      '',
      '   ',
    ])('should reject an empty item name: "%s"', async (name) => {
      await expect(handler.execute(TestAddItemToCatalogue.with({ name }))).rejects.toThrow(EmptyValueError);
      expect(store.newEvents()).toEqual([]);
    });

    it('should reject a negative price', async () => {
      await expect(handler.execute(TestAddItemToCatalogue.with({ price: -100 }))).rejects.toThrow(InvalidPriceError);
      expect(store.newEvents()).toEqual([]);
    });

    it('should reject a fractional price (cents are whole numbers)', async () => {
      await expect(handler.execute(TestAddItemToCatalogue.with({ price: 12.5 }))).rejects.toThrow(InvalidPriceError);
      expect(store.newEvents()).toEqual([]);
    });

  });
});
