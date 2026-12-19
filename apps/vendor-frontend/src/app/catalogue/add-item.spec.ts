import { screen } from '@testing-library/angular';
import { AddItemPageObject } from './add-item.page-object';
import { catalogueOf, FakeCatalogueFacade } from './fake.catalogue.facade';
import { CatalogueItemView } from './catalogue';
import { pricesOf } from '../market-prices/fake.market-prices.facade';
import { schedulesOf } from '../markets/fake.market-schedule.facade';
import { MarketScheduleView } from '../markets/market-schedules';

const anImage = () => new File(['bytes'], 'plat.jpg', { type: 'image/jpeg' });

const existing: CatalogueItemView = {
  itemId: 'item-1',
  name: 'Bœuf bourguignon',
  description: 'Mijoté maison',
  price: 1300,
  imageReference: 'v1/items/acme/item-1',
  allergens: ['gluten', 'milk'],
};

const pizza: CatalogueItemView = {
  itemId: 'item-1',
  name: 'Pizza',
  description: 'Wood-fired',
  imageReference: '',
  allergens: ['gluten', 'milk'],
  variants: [
    { id: 'margherita', name: 'Margherita', description: 'tomato', price: 900 },
    { id: 'pepperoni', name: 'Pepperoni', description: 'spicy', price: 1200 },
  ],
};

const schedule = (marketId: string, name: string): MarketScheduleView => ({
  scheduleId: `schedule-${marketId}`,
  marketId,
  market: { name, codePostal: '75011', town: 'Paris' },
  startDate: '2026-07-15',
  days: [{ day: 'TUE', startTime: '08:00', endTime: '13:00' }],
  frequency: { weeks: 1 },
});

describe('AddItem', () => {
  it('starts a fresh item, clearing any leftover photo state', async () => {
    const catalogue = new FakeCatalogueFacade();
    await AddItemPageObject.render({ catalogue });

    expect(catalogue.began).toBe(true);
  });

  it('offers to take a photo with the camera', async () => {
    const page = await AddItemPageObject.render();

    expect(page.cameraInput().getAttribute('capture')).toBe('environment');
    expect(page.cameraInput().getAttribute('accept')).toBe('image/*');
    expect(page.takePhotoButton()).toBeInTheDocument();
  });

  it('offers a photo from the roll, without forcing the camera', async () => {
    const page = await AddItemPageObject.render();

    expect(page.rollInput().getAttribute('accept')).toBe('image/*');
    expect(page.rollInput().hasAttribute('capture')).toBe(false);
    expect(page.choosePhotoButton()).toBeInTheDocument();
  });

  it('uploads a photo picked from the roll', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });
    const file = anImage();

    page.choosePhotoFromRoll(file);

    expect(catalogue.uploadedPhoto?.file).toBe(file);
  });

  it('uploads the picked photo under a freshly minted item id', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });
    const file = anImage();

    page.takePhoto(file);

    expect(catalogue.uploadedPhoto?.file).toBe(file);
    expect(catalogue.uploadedPhoto?.itemId).toMatch(/.+/);
  });

  it('hands a heavy photo straight to the upload, which decides on size after shrinking it', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });
    const big = new File(['x'], 'huge.jpg', { type: 'image/jpeg' });
    Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 });

    page.takePhoto(big);

    expect(catalogue.uploadedPhoto?.file).toBe(big);
  });

  it('says so when a photo is refused as too heavy', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });

    catalogue.photoTooLarge.set(true);
    page.detectChanges();

    expect(screen.getByText(/trop lourde/i)).toBeVisible();
  });

  it('shows an uploading state while the photo is sent', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });

    catalogue.photoUploading.set(true);
    page.detectChanges();

    expect(page.uploadingStatus()).toBeInTheDocument();
    expect(page.takePhotoButton()).toBeDisabled();
    expect(page.choosePhotoButton()).toBeDisabled();
  });

  it('previews the uploaded photo', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });

    catalogue.newPhotoReference.set('v1/items/acme/coq');
    page.detectChanges();

    expect(page.photo()).toHaveAttribute(
      'src',
      expect.stringContaining('c_fill,w_600,h_400,q_auto,f_webp/v1/items/acme/coq'),
    );
  });

  it('shows an error when the photo upload fails', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });

    catalogue.photoError.set(true);
    page.detectChanges();

    expect(screen.getByText(/échoué/i)).toBeVisible();
  });

  it('reveals a two-row formats editor when "Plusieurs formats" is chosen', async () => {
    const page = await AddItemPageObject.render();

    page.chooseSeveralFormats();

    expect(page.formatNames()).toHaveLength(2);
  });

  it('adds a variant item, sending its formats and no price', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });
    page
      .enterName('Pizza')
      .chooseSeveralFormats()
      .enterFormat(1, 'Petite', '9,50')
      .enterFormat(2, 'Grande', '16,00')
      .declareNoAllergens();

    page.add();

    expect(catalogue.addedItem).toEqual({
      itemId: expect.stringMatching(/.+/),
      name: 'Pizza',
      description: '',
      allergens: [],
      variants: [
        { id: expect.any(String), name: 'Petite', description: '', price: 950 },
        { id: expect.any(String), name: 'Grande', description: '', price: 1600 },
      ],
      imageReference: undefined,
    });
  });

  it('sends each format of a new dish with an ID of its own', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });
    page
      .enterName('Pizza')
      .chooseSeveralFormats()
      .enterFormat(1, 'Petite', '9,50')
      .enterFormat(2, 'Grande', '16,00')
      .declareNoAllergens();

    page.add();

    const ids = catalogue.addedItem?.variants?.map((variant) => variant.id);
    expect(ids).toEqual([expect.stringMatching(/.+/), expect.stringMatching(/.+/)]);
    expect(new Set(ids).size).toBe(2);
  });

  it('adds and removes format rows, keeping at least two', async () => {
    const page = await AddItemPageObject.render();
    page.chooseSeveralFormats();

    expect(page.formatNames()).toHaveLength(2);
    expect(page.deleteFormatButton(1)).toBeDisabled();

    page.addFormat();
    expect(page.formatNames()).toHaveLength(3);

    expect(page.deleteFormatButton(1)).toBeEnabled();
    page.askToDeleteFormat(1).confirmFormatDelete(1);
    expect(page.formatNames()).toHaveLength(2);
  });

  it('asks before deleting a format, standing that row\'s arrows down while it does', async () => {
    const page = await AddItemPageObject.render();
    page.chooseSeveralFormats().addFormat();

    page.askToDeleteFormat(1);

    expect(page.confirmFormatDeleteButton(1)).toBeInTheDocument();
    expect(page.queryMoveFormatDownButton(1)).not.toBeInTheDocument();
    expect(page.queryMoveFormatUpButton(1)).not.toBeInTheDocument();
    // the rows that were not asked about keep theirs
    expect(page.moveFormatDownButton(2)).toBeInTheDocument();
    expect(page.formatNames()).toHaveLength(3);
  });

  it('abandons a pending format delete when the vendor presses elsewhere', async () => {
    const page = await AddItemPageObject.render();
    page.chooseSeveralFormats().addFormat().askToDeleteFormat(1);

    page.pressElsewhere();

    expect(page.queryConfirmFormatDeleteButton()).not.toBeInTheDocument();
    expect(page.moveFormatDownButton(1)).toBeInTheDocument();
    expect(page.formatNames()).toHaveLength(3);
  });

  // The pending row is tracked by index, so anything that renumbers the list has to drop it —
  // otherwise the second tap lands on whichever format has since moved into that slot.
  it('drops a pending format delete when another row is reordered', async () => {
    const page = await AddItemPageObject.render();
    page.chooseSeveralFormats().addFormat().askToDeleteFormat(1);

    page.moveFormatDown(2);

    expect(page.queryConfirmFormatDeleteButton()).not.toBeInTheDocument();
    expect(page.formatNames()).toHaveLength(3);
  });

  it('will not submit a formats item while a format row is incomplete', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });

    page
      .enterName('Pizza')
      .chooseSeveralFormats()
      .enterFormat(1, 'Petite', '9,50')
      .enterFormat(2, 'Grande'); // second format's price left empty

    page.add();

    expect(catalogue.addedItem).toBeUndefined();
  });

  it('reorders formats with the up and down controls', async () => {
    const page = await AddItemPageObject.render();
    page.chooseSeveralFormats().enterFormat(1, 'Petite').enterFormat(2, 'Grande');

    expect(page.moveFormatUpButton(1)).toBeDisabled();
    expect(page.moveFormatDownButton(2)).toBeDisabled();

    page.moveFormatDown(1);

    expect(page.formatNames().map((name) => name.value)).toEqual(['Grande', 'Petite']);
  });

  it('switches back to a single price', async () => {
    const page = await AddItemPageObject.render();
    page.chooseSeveralFormats();

    page.chooseSinglePrice();

    expect(page.priceField()).toBeInTheDocument();
  });

  it('heads each format with its number and the name typed into it', async () => {
    const page = await AddItemPageObject.render();
    page.chooseSeveralFormats();

    page.enterFormat(1, 'Petite');

    expect(screen.getByText('Petite', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText('2', { selector: 'span' })).toBeInTheDocument();
  });

  it('adds a format at the end', async () => {
    const page = await AddItemPageObject.render();
    page.chooseSeveralFormats().enterFormat(1, 'Petite').enterFormat(2, 'Grande');

    page.addFormat();

    expect(page.formatNames().map((name) => name.value)).toEqual(['Petite', 'Grande', '']);
  });

  it('moves a format up', async () => {
    const page = await AddItemPageObject.render();
    page.chooseSeveralFormats().enterFormat(1, 'Petite').enterFormat(2, 'Grande');

    page.moveFormatUp(2);

    expect(page.formatNames().map((name) => name.value)).toEqual(['Grande', 'Petite']);
  });

  it('deletes the format it confirmed', async () => {
    const page = await AddItemPageObject.render();
    page.chooseSeveralFormats().addFormat().enterFormat(1, 'Petite').enterFormat(2, 'Moyenne').enterFormat(3, 'Grande');

    page.askToDeleteFormat(2).confirmFormatDelete(2);

    expect(page.formatNames().map((name) => name.value)).toEqual(['Petite', 'Grande']);
  });

  it('asks nothing of the next format once one is deleted', async () => {
    const page = await AddItemPageObject.render();
    page.chooseSeveralFormats().addFormat();

    page.askToDeleteFormat(1).confirmFormatDelete(1);

    expect(page.queryConfirmFormatDeleteButton()).not.toBeInTheDocument();
  });

  it('drops a pending format delete when a format is added', async () => {
    const page = await AddItemPageObject.render();
    page.chooseSeveralFormats().addFormat().askToDeleteFormat(1);

    page.addFormat();

    expect(page.queryConfirmFormatDeleteButton()).not.toBeInTheDocument();
  });

  it('drops a pending format delete when another row is moved up', async () => {
    const page = await AddItemPageObject.render();
    page.chooseSeveralFormats().addFormat().askToDeleteFormat(1);

    page.moveFormatUp(3);

    expect(page.queryConfirmFormatDeleteButton()).not.toBeInTheDocument();
  });

  it('adds each format with its detail', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });
    page
      .enterName('Pizza')
      .chooseSeveralFormats()
      .enterFormat(1, 'Petite', '9,50')
      .enterFormatDetail(1, '250 g')
      .enterFormat(2, 'Grande', '16,00')
      .declareNoAllergens();

    page.add();

    expect(catalogue.addedItem?.variants).toEqual([
      { id: expect.any(String), name: 'Petite', description: '250 g', price: 950 },
      { id: expect.any(String), name: 'Grande', description: '', price: 1600 },
    ]);
  });

  it('will not take a format named only with spaces', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });

    page
      .enterName('Pizza')
      .chooseSeveralFormats()
      .enterFormat(1, '   ', '9,50')
      .enterFormat(2, 'Grande', '16,00')
      .declareNoAllergens();

    page.add();

    expect(catalogue.addedItem).toBeUndefined();
  });

  it('flags a format left without a name when the vendor tries to add', async () => {
    const page = await AddItemPageObject.render();

    page
      .enterName('Pizza')
      .chooseSeveralFormats()
      .enterFormat(1, '   ', '9,50')
      .enterFormat(2, 'Grande', '16,00')
      .declareNoAllergens()
      .add();

    expect(page.formatNames()[0]).toHaveAttribute('aria-invalid', 'true');
    expect(page.formatNames()[0]).toHaveAccessibleDescription('Le nom du format est requis.');
    expect(page.formatNames()[1]).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('flags a format whose price does not read as euros when the vendor tries to add', async () => {
    const page = await AddItemPageObject.render();

    page
      .enterName('Pizza')
      .chooseSeveralFormats()
      .enterFormat(1, 'Petite', 'neuf')
      .enterFormat(2, 'Grande', '16,00')
      .declareNoAllergens()
      .add();

    expect(page.formatPrices()[0]).toHaveAttribute('aria-invalid', 'true');
    expect(page.formatPrices()[0]).toHaveAccessibleDescription('Indiquez un prix, par exemple 9,50.');
    expect(page.formatPrices()[1]).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('stops flagging a format once the vendor changes it, until they try again', async () => {
    const page = await AddItemPageObject.render();
    page
      .enterName('Pizza')
      .chooseSeveralFormats()
      .enterFormat(1, 'Petite', 'neuf')
      .enterFormat(2, 'Grande', '16,00')
      .declareNoAllergens()
      .add();

    page.enterFormat(1, 'Petite', 'neuf !');

    expect(page.formatPrices()[0]).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText(/par exemple 9,50/i)).not.toBeInTheDocument();
  });

  it('says the formats share a name when the vendor tries to add', async () => {
    const page = await AddItemPageObject.render();

    page
      .enterName('Pizza')
      .chooseSeveralFormats()
      .enterFormat(1, 'Grande', '9,50')
      .enterFormat(2, 'Grande', '16,00')
      .declareNoAllergens()
      .add();

    expect(screen.getByRole('alert')).toHaveTextContent('Donnez un nom différent à chaque format.');
  });

  it('stops saying the formats share a name once the vendor renames one', async () => {
    const page = await AddItemPageObject.render();
    page
      .enterName('Pizza')
      .chooseSeveralFormats()
      .enterFormat(1, 'Grande', '9,50')
      .enterFormat(2, 'Grande', '16,00')
      .declareNoAllergens()
      .add();

    page.enterFormat(1, 'Petite');

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('will not take a format whose price does not read as euros', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });
    page
      .enterName('Pizza')
      .chooseSeveralFormats()
      .enterFormat(1, 'Petite', 'neuf')
      .enterFormat(2, 'Grande', '16,00')
      .declareNoAllergens();

    page.add();

    expect(catalogue.addedItem).toBeUndefined();
  });

  it('counts format names that differ only by spaces as the same', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });

    page
      .enterName('Pizza')
      .chooseSeveralFormats()
      .enterFormat(1, 'Grande', '9,50')
      .enterFormat(2, 'Grande ', '16,00')
      .declareNoAllergens();

    page.add();

    expect(catalogue.addedItem).toBeUndefined();
  });

  it('will not submit a formats item with duplicate format names', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });

    page
      .enterName('Pizza')
      .chooseSeveralFormats()
      .enterFormat(1, 'Grande', '9,50')
      .enterFormat(2, 'Grande', '16,00')
      .declareNoAllergens();

    page.add();

    expect(catalogue.addedItem).toBeUndefined();
  });

  it('will not add a dish without a name', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });

    page.enterPrice('12,00').declareNoAllergens().add();

    expect(catalogue.addedItem).toBeUndefined();
  });

  it('adds an item with no photo, sending no image reference', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });
    page.enterName('Parmentier de canard').enterPrice('12,00').declareNoAllergens();

    page.add();

    expect(catalogue.addedItem).toEqual({
      itemId: expect.stringMatching(/.+/),
      name: 'Parmentier de canard',
      description: '',
      price: 1200,
      imageReference: undefined,
      allergens: [],
    });
  });

  it('will not submit while a price cannot be read as euros', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });
    catalogue.newPhotoReference.set('v1/items/acme/coq');

    page.enterName('Parmentier de canard').enterPrice('gratuit').declareNoAllergens();

    page.add();

    expect(catalogue.addedItem).toBeUndefined();
  });

  it('lets the vendor press Ajouter before the dish is complete, saying nothing under it', async () => {
    const page = await AddItemPageObject.render();

    expect(page.addButton()).toBeEnabled();
    expect(page.addButton()).not.toHaveAttribute('aria-describedby');
  });

  it('flags the name when the vendor tries to add without one', async () => {
    const page = await AddItemPageObject.render();

    page.add();

    expect(page.nameField()).toHaveAttribute('aria-invalid', 'true');
    expect(page.nameField()).toHaveAccessibleDescription('Le nom du plat est requis.');
  });

  it('flags a price that does not read as euros when the vendor tries to add', async () => {
    const page = await AddItemPageObject.render();

    page.enterName('Parmentier de canard').enterPrice('gratuit').declareNoAllergens().add();

    expect(page.priceField()).toHaveAttribute('aria-invalid', 'true');
    expect(page.priceField()).toHaveAccessibleDescription('Indiquez un prix, par exemple 12,00.');
  });

  it('stops flagging the price once the vendor changes it, until they try again', async () => {
    const page = await AddItemPageObject.render();
    page.enterName('Parmentier de canard').enterPrice('gratuit').declareNoAllergens().add();

    page.enterPrice('gratuit !');

    expect(page.priceField()).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText(/par exemple 12,00/i)).not.toBeInTheDocument();
  });

  it('leaves a blank name and an unreadable price unflagged until the vendor tries to add', async () => {
    const page = await AddItemPageObject.render();

    page.leaveName().enterPrice('gratuit').leavePrice();

    expect(page.nameField()).not.toHaveAttribute('aria-invalid', 'true');
    expect(page.priceField()).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('adds the item with its price in cents and the uploaded photo, reusing the upload item id', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });
    page.takePhoto(anImage());
    catalogue.newPhotoReference.set('v1/items/acme/coq');
    page
      .enterName('Parmentier de canard')
      .enterPrice('12,50')
      .declareNoAllergens()
      .enterDescription('Confit effiloché');

    page.add();

    expect(catalogue.addedItem).toEqual({
      itemId: catalogue.uploadedPhoto?.itemId,
      name: 'Parmentier de canard',
      description: 'Confit effiloché',
      price: 1250,
      imageReference: 'v1/items/acme/coq',
      allergens: [],
    });
  });

  describe('editing an existing item', () => {
    it('prefills the form with the existing item, price back in euros', async () => {
      const page = await AddItemPageObject.render({ catalogue: catalogueOf(existing), itemId: 'item-1' });

      expect(page.nameField()).toHaveValue('Bœuf bourguignon');
      expect(page.priceField()).toHaveValue('13,00');
      expect(page.descriptionField()).toHaveValue('Mijoté maison');
    });

    it('opens a variant item in formats mode, prefilled', async () => {
      const page = await AddItemPageObject.render({ catalogue: catalogueOf(pizza), itemId: 'item-1' });

      expect(page.formatNames().map((name) => name.value)).toEqual(['Margherita', 'Pepperoni']);
      expect(page.formatPrices().map((price) => price.value)).toEqual(['9,00', '12,00']);
    });

    it('says it is changing a dish', async () => {
      await AddItemPageObject.render({ catalogue: catalogueOf(existing), itemId: 'item-1' });

      expect(screen.getByRole('heading', { name: 'Modifier le plat' })).toBeInTheDocument();
    });

    it('opens the dish its link names, not the first on the carte', async () => {
      const page = await AddItemPageObject.render({
        catalogue: catalogueOf(existing, { ...existing, itemId: 'item-2', name: 'Blanquette de veau' }),
        itemId: 'item-2',
      });

      expect(page.nameField()).toHaveValue('Blanquette de veau');
    });

    it('prefills each format\'s detail', async () => {
      const page = await AddItemPageObject.render({ catalogue: catalogueOf(pizza), itemId: 'item-1' });

      expect(page.formatDetails().map((detail) => detail.value)).toEqual(['tomato', 'spicy']);
    });

    it('shows the current photo', async () => {
      const page = await AddItemPageObject.render({ catalogue: catalogueOf(existing), itemId: 'item-1' });

      expect(page.photo()).toHaveAttribute('src', expect.stringContaining('v1/items/acme/item-1'));
    });

    it('revises the item on submit rather than adding', async () => {
      const catalogue = catalogueOf(existing);
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });
      page.enterName('Bœuf mode').enterPrice('14,00');

      page.save();

      expect(catalogue.revisedItem).toEqual({ itemId: 'item-1', name: 'Bœuf mode', description: 'Mijoté maison', price: 1400, allergens: ['gluten', 'milk'] });
      expect(catalogue.addedItem).toBeUndefined();
    });

    it('sends back each format’s ID as listed, a format added getting a new one', async () => {
      const catalogue = catalogueOf(pizza);
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });
      page.addFormat().enterFormat(3, 'Calzone', '11,00');

      page.save();

      const ids = catalogue.revisedItem?.variants?.map((variant) => variant.id);
      expect(ids?.slice(0, 2)).toEqual(['margherita', 'pepperoni']);
      expect(ids?.[2]).toMatch(/.+/);
      expect(ids?.[2]).not.toMatch(/margherita|pepperoni/);
    });

    it('keeps a renamed format’s ID', async () => {
      const catalogue = catalogueOf(pizza);
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });
      page.enterFormat(1, 'Reine');

      page.save();

      expect(catalogue.revisedItem?.variants?.map((variant) => variant.id)).toEqual(['margherita', 'pepperoni']);
    });

    it('keeps a moved format’s ID', async () => {
      const catalogue = catalogueOf(pizza);
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });
      page.moveFormatDown(1);

      page.save();

      expect(catalogue.revisedItem?.variants?.map((variant) => variant.id)).toEqual(['pepperoni', 'margherita']);
    });

    it('gives a new ID to a format deleted and added again under the same name', async () => {
      const catalogue = catalogueOf(pizza);
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });
      page.addFormat().askToDeleteFormat(1).confirmFormatDelete(1).enterFormat(2, 'Margherita', '9,00');

      page.save();

      const ids = catalogue.revisedItem?.variants?.map((variant) => variant.id);
      expect(ids?.[0]).toBe('pepperoni');
      expect(ids?.[1]).not.toBe('margherita');
    });

    it('keeps the formats’ IDs through a switch to one price and back', async () => {
      const catalogue = catalogueOf(pizza);
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });
      page.chooseSinglePrice().chooseSeveralFormats();

      page.save();

      expect(catalogue.revisedItem?.variants?.map((variant) => variant.id)).toEqual(['margherita', 'pepperoni']);
    });

    describe('a renamed format a market prices', () => {
      const priced = () => ({
        catalogue: catalogueOf(pizza),
        prices: pricesOf({ 'market-1': { 'item-1': { Margherita: 1000 } } }),
        schedules: schedulesOf(schedule('market-1', 'Marché de Belleville')),
        itemId: 'item-1',
      });

      it('asks to confirm the save, sending nothing yet', async () => {
        const feeds = priced();
        const page = await AddItemPageObject.render(feeds);
        page.enterFormat(1, 'Reine');

        page.save();

        expect(page.queryPriceLossSheet()).toBeInTheDocument();
        expect(feeds.catalogue.revisedItem).toBeUndefined();
      });

      it('lists each renamed format with its old name and the markets that priced it', async () => {
        const page = await AddItemPageObject.render({
          catalogue: catalogueOf(pizza),
          prices: pricesOf({
            'market-1': { 'item-1': { Margherita: 1000 } },
            'market-2': { 'item-1': { Margherita: 1100, Pepperoni: 1300 } },
            'market-3': { 'item-1': { Pepperoni: 1250 } },
          }),
          schedules: schedulesOf(
            schedule('market-1', 'Marché de Belleville'),
            schedule('market-2', 'Marché des Halles'),
            schedule('market-3', 'Marché d’Aligre'),
          ),
          itemId: 'item-1',
        });
        page.enterFormat(1, 'Reine');

        page.save();

        const losses = page.priceLosses();
        expect(losses).toHaveLength(1);
        expect(losses[0]).toHaveTextContent(/Reine.*Margherita.*Marché de Belleville.*Marché des Halles/);
        expect(losses[0]).not.toHaveTextContent('Aligre');
      });

      it('sends the revision on Enregistrer quand même', async () => {
        const feeds = priced();
        const page = await AddItemPageObject.render(feeds);
        page.enterFormat(1, 'Reine').save();
        expect(page.querySaveAnywayButton()).toBeInTheDocument();

        page.saveAnyway();

        expect(feeds.catalogue.revisedItem?.variants?.[0]).toMatchObject({ id: 'margherita', name: 'Reine' });
      });

      it('closes the sheet on Annuler, sending nothing, the form as typed', async () => {
        const feeds = priced();
        const page = await AddItemPageObject.render(feeds);
        page.enterFormat(1, 'Reine').save();
        expect(page.queryCancelPriceLossButton()).toBeInTheDocument();

        page.cancelPriceLoss();

        expect(page.queryPriceLossSheet()).toBeNull();
        expect(feeds.catalogue.revisedItem).toBeUndefined();
        expect(page.formatNames()[0]).toHaveValue('Reine');
      });

      it.each([
        ['a renamed format no market prices', (page: AddItemPageObject) => page.enterFormat(2, 'Diavola')],
        ['a deleted format a market priced', (page: AddItemPageObject) => page.addFormat().enterFormat(3, 'Calzone', '11,00').askToDeleteFormat(1).confirmFormatDelete(1)],
      ])('saves with no sheet for %s', async (_, change) => {
        const feeds = priced();
        const page = await AddItemPageObject.render(feeds);
        change(page);

        page.save();

        expect(page.queryPriceLossSheet()).toBeNull();
        expect(feeds.catalogue.revisedItem).toBeDefined();
      });
    });

    it('uploads a newly picked photo under the existing item id', async () => {
      const catalogue = catalogueOf(existing);
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });

      page.takePhoto(anImage());

      expect(catalogue.uploadedPhoto?.itemId).toBe('item-1');
    });

    it('offers to delete the item', async () => {
      const page = await AddItemPageObject.render({ catalogue: catalogueOf(existing), itemId: 'item-1' });

      expect(page.deleteButton()).toBeInTheDocument();
    });

    it('asks the vendor to confirm rather than deleting on the first tap', async () => {
      const catalogue = catalogueOf(existing);
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });

      page.askToDelete();

      expect(catalogue.retiredItem).toBeUndefined();
      expect(page.confirmDeleteButton()).toBeInTheDocument();
      expect(page.cancelDeleteButton()).toBeInTheDocument();
    });

    it('retires the item once the vendor confirms', async () => {
      const catalogue = catalogueOf(existing);
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });
      page.askToDelete();

      page.confirmDelete();

      expect(catalogue.retiredItem).toBe('item-1');
    });

    it('abandons the deletion when the vendor backs out', async () => {
      const catalogue = catalogueOf(existing);
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });
      page.askToDelete();

      page.cancelDelete();

      expect(catalogue.retiredItem).toBeUndefined();
      expect(page.deleteButton()).toBeInTheDocument();
    });

    it('abandons the deletion when the vendor presses elsewhere', async () => {
      const catalogue = catalogueOf(existing);
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });
      page.askToDelete();

      page.pressElsewhere();

      expect(catalogue.retiredItem).toBeUndefined();
      expect(page.deleteButton()).toBeInTheDocument();
    });

    it('does not submit the form when confirming the deletion', async () => {
      const catalogue = catalogueOf(existing);
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });
      page.askToDelete();

      page.confirmDelete();

      expect(catalogue.revisedItem).toBeUndefined();
    });
  });

  // INCO 1169/2011: a dish says which of the 14 it contains. "None" is a declaration the
  // vendor makes, never what an untouched form means (ALLERGENS-PLAN.md decision 3).
  describe('declaring allergens', () => {
    it('offers the 14 allergens of the regulation, and none of them', async () => {
      const page = await AddItemPageObject.render();

      expect(page.allergens()).toHaveLength(15);
      expect(page.allergen(/céréales contenant du gluten/i)).not.toBeChecked();
      expect(page.allergen(/anhydride sulfureux et sulfites/i)).not.toBeChecked();
    });

    it("adds the dish with the allergens ticked, in the regulation's order", async () => {
      const catalogue = new FakeCatalogueFacade();
      const page = await AddItemPageObject.render({ catalogue });
      page.enterName('Parmentier de canard').enterPrice('12,00');

      page.tickAllergen(/^lait$/i).tickAllergen(/céréales contenant du gluten/i).add();

      expect(catalogue.addedItem?.allergens).toEqual(['gluten', 'milk']);
    });

    it('adds the dish as containing none of the 14 when the vendor says so', async () => {
      const catalogue = new FakeCatalogueFacade();
      const page = await AddItemPageObject.render({ catalogue });
      page.enterName('Parmentier de canard').enterPrice('12,00');

      page.declareNoAllergens().add();

      expect(catalogue.addedItem?.allergens).toEqual([]);
    });

    it('will not add a dish whose allergens are not declared', async () => {
      const catalogue = new FakeCatalogueFacade();
      const page = await AddItemPageObject.render({ catalogue });

      page.enterName('Parmentier de canard').enterPrice('12,00');

      page.add();

      expect(catalogue.addedItem).toBeUndefined();
    });

    it('flags the allergens when the vendor tries to add without declaring them', async () => {
      const page = await AddItemPageObject.render();

      page.enterName('Parmentier de canard').enterPrice('12,00').add();

      expect(page.allergensGroup()).toHaveAccessibleDescription('Cochez les allergènes du plat, ou « Aucun ».');
    });

    it('stops flagging the allergens once the vendor declares them', async () => {
      const page = await AddItemPageObject.render();
      page.enterName('Parmentier de canard').enterPrice('12,00').add();

      page.tickAllergen(/^lait$/i);

      expect(page.allergensGroup()).not.toHaveAccessibleDescription();
      expect(screen.queryByText('Cochez les allergènes du plat, ou « Aucun ».')).not.toBeInTheDocument();
    });

    it('clears the ticked allergens when the vendor ticks none', async () => {
      const page = await AddItemPageObject.render();
      page.tickAllergen(/^œufs$/i);

      page.declareNoAllergens();

      expect(page.allergen(/^œufs$/i)).not.toBeChecked();
      expect(page.noAllergensCheckbox()).toBeChecked();
    });

    it('stops saying none once the vendor ticks an allergen', async () => {
      const page = await AddItemPageObject.render();
      page.declareNoAllergens();

      page.tickAllergen(/^moutarde$/i);

      expect(page.noAllergensCheckbox()).not.toBeChecked();
      expect(page.allergen(/^moutarde$/i)).toBeChecked();
    });

    it('leaves the dish undeclared once the vendor unticks none', async () => {
      const catalogue = new FakeCatalogueFacade();
      const page = await AddItemPageObject.render({ catalogue });
      page.enterName('Parmentier de canard').enterPrice('12,00').declareNoAllergens();

      page.declareNoAllergens();

      expect(page.noAllergensCheckbox()).not.toBeChecked();
      page.add();

      expect(catalogue.addedItem).toBeUndefined();
    });

    // Unticking the last box is not a claim that the dish is safe.
    it('leaves the dish undeclared, not allergen-free, once its last allergen is unticked', async () => {
      const catalogue = new FakeCatalogueFacade();
      const page = await AddItemPageObject.render({ catalogue });
      page.enterName('Parmentier de canard').enterPrice('12,00').tickAllergen(/^soja$/i);

      page.untickAllergen(/^soja$/i);

      expect(page.noAllergensCheckbox()).not.toBeChecked();
      page.add();

      expect(catalogue.addedItem).toBeUndefined();
    });

    describe('on a dish already on the carte', () => {
      const dish: CatalogueItemView = {
        itemId: 'item-1', name: 'Bœuf bourguignon', description: '', price: 1300, imageReference: '', allergens: ['celery', 'sulphites'],
      };

      it('ticks the allergens it declares', async () => {
        const page = await AddItemPageObject.render({ catalogue: catalogueOf(dish), itemId: 'item-1' });

        expect(page.allergen(/^céleri$/i)).toBeChecked();
        expect(page.allergen(/anhydride sulfureux et sulfites/i)).toBeChecked();
        expect(page.allergen(/^lait$/i)).not.toBeChecked();
      });

      it('ticks none for a dish declared free of the 14', async () => {
        const page = await AddItemPageObject.render({ catalogue: catalogueOf({ ...dish, allergens: [] }), itemId: 'item-1' });

        expect(page.noAllergensCheckbox()).toBeChecked();
      });

      // Added before allergens existed: the vendor has to say, the form will not assume.
      it('asks for the allergens of a dish that has never declared them', async () => {
        const catalogue = catalogueOf({ ...dish, allergens: null });
        const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });

        page.save();

        expect(catalogue.revisedItem).toBeUndefined();
        expect(page.allergensGroup()).toHaveAccessibleDescription('Cochez les allergènes du plat, ou « Aucun ».');
      });

      it('revises the dish with the allergens as changed', async () => {
        const catalogue = catalogueOf(dish);
        const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });

        page.untickAllergen(/^céleri$/i).save();

        expect(catalogue.revisedItem?.allergens).toEqual(['sulphites']);
      });
    });
  });

  it('will not add the dish while a photo is still uploading', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });
    page.enterName('Parmentier de canard').enterPrice('12,00').declareNoAllergens();

    catalogue.photoUploading.set(true);
    page.detectChanges();

    page.add();

    expect(catalogue.addedItem).toBeUndefined();
  });

  it('asks the vendor to wait when they try to add while a photo is still uploading', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });
    page.enterName('Parmentier de canard').enterPrice('12,00').declareNoAllergens();
    catalogue.photoUploading.set(true);
    page.detectChanges();

    page.add();

    expect(screen.getByRole('alert')).toHaveTextContent("Attendez la fin de l'envoi de la photo.");
  });

  it('stops asking the vendor to wait once the photo is sent', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });
    page.enterName('Parmentier de canard').enterPrice('12,00').declareNoAllergens();
    catalogue.photoUploading.set(true);
    page.detectChanges().add();

    catalogue.photoUploading.set(false);
    page.detectChanges();

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('offers to retake the photo once there is one', async () => {
    const catalogue = new FakeCatalogueFacade();
    const page = await AddItemPageObject.render({ catalogue });

    catalogue.newPhotoReference.set('v1/vendors/acme/items/coq');
    page.detectChanges();

    expect(screen.getByRole('button', { name: /reprendre/i })).toBeInTheDocument();
  });

  it('does not wait for the catalogue to start a new dish', async () => {
    const catalogue = new FakeCatalogueFacade();
    catalogue.loading.set(true);
    const page = await AddItemPageObject.render({ catalogue });

    expect(page.nameField()).toBeInTheDocument();
  });

  it('offers no delete for an item that does not exist yet', async () => {
    const page = await AddItemPageObject.render();

    expect(page.queryDeleteButton()).not.toBeInTheDocument();
  });

  // A cold direct-nav to an edit link — a bookmark, a refresh — arrives before the
  // catalogue does. The screen used to read its dish once at field init and render an
  // empty form, which saving then wrote back over the real one; a route guard held the
  // navigation to hide it. The screen waits for its own data instead.
  describe('editing an item the store has not delivered yet', () => {
    function stillLoading(): FakeCatalogueFacade {
      const catalogue = new FakeCatalogueFacade();
      catalogue.loading.set(true);
      return catalogue;
    }

    function deliver(catalogue: FakeCatalogueFacade, items: CatalogueItemView[]) {
      catalogue.holding(...items);
      catalogue.loading.set(false);
    }

    it('asks for the catalogue itself, now that no guard warms it', async () => {
      const catalogue = stillLoading();
      await AddItemPageObject.render({ catalogue, itemId: 'item-1' });

      expect(catalogue.loaded).toBe(true);
    });

    it('waits rather than offering an empty form', async () => {
      const page = await AddItemPageObject.render({ catalogue: stillLoading(), itemId: 'item-1' });

      expect(page.loadingStatus()).toBeInTheDocument();
      expect(page.queryNameField()).not.toBeInTheDocument();
      expect(page.querySaveButton()).not.toBeInTheDocument();
    });

    it('prefills once the dish arrives', async () => {
      const catalogue = stillLoading();
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });

      deliver(catalogue, [existing]);
      page.detectChanges();

      expect(page.nameField()).toHaveValue('Bœuf bourguignon');
      expect(page.priceField()).toHaveValue('13,00');
    });

    // The hazard the old shape hid: minting an id at field init picked create-mode before
    // the dish landed, so a save on a cold refresh added a second copy instead of editing.
    it('revises the dish that arrives rather than adding a second copy', async () => {
      const catalogue = stillLoading();
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });
      deliver(catalogue, [existing]);
      page.detectChanges();

      page.enterName('Bœuf mode').save();

      expect(catalogue.revisedItem).toEqual({
        itemId: 'item-1',
        name: 'Bœuf mode',
        description: 'Mijoté maison',
        price: 1300,
        allergens: ['gluten', 'milk'],
      });
      expect(catalogue.addedItem).toBeUndefined();
    });

    it('opens a late variant dish in formats mode', async () => {
      const catalogue = stillLoading();
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });

      deliver(catalogue, [pizza]);
      page.detectChanges();

      expect(page.formatNames().map((name) => name.value)).toEqual(['Margherita', 'Pepperoni']);
    });

    // A photo finishing its upload patches the item in the store. That must not reach in
    // and retype the fields the vendor is working in.
    it('keeps what the vendor typed when the store updates underneath', async () => {
      const catalogue = stillLoading();
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });
      deliver(catalogue, [existing]);
      page.detectChanges().enterName('Bœuf mode');

      catalogue.holding({ ...existing, imageReference: 'v2/items/acme/item-1' });
      page.detectChanges();

      expect(page.nameField()).toHaveValue('Bœuf mode');
    });

    it('keeps the pricing the vendor chose when the store updates underneath', async () => {
      const catalogue = stillLoading();
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });
      deliver(catalogue, [existing]);
      page.detectChanges().chooseSeveralFormats();

      catalogue.holding({ ...existing, imageReference: 'v2/items/acme/item-1' });
      page.detectChanges();

      expect(page.formatNames()).toHaveLength(2);
    });

    it('says so when the dish is no longer on the carte, offering no save', async () => {
      const catalogue = stillLoading();
      const page = await AddItemPageObject.render({ catalogue, itemId: 'item-1' });

      deliver(catalogue, []);
      page.detectChanges();

      expect(screen.getByText(/n'est plus à votre carte/i)).toBeVisible();
      expect(page.catalogueLink()).toBeInTheDocument();
      expect(page.querySaveButton()).not.toBeInTheDocument();
    });
  });
});
