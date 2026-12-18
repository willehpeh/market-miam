import { onTestFinished } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { waitFor } from '@testing-library/angular';
import { provideState, provideStore } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { provideRouter, Router } from '@angular/router';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Catalogue, CatalogueItemView } from './catalogue';
import { HttpCatalogue } from './http.catalogue';
import { catalogueFeature } from './state/catalogue.state';
import { CatalogueEffects } from './state/catalogue.effects';
import { CatalogueFacade } from './catalogue.facade';
import { StoreCatalogueFacade } from './store.catalogue.facade';
import { Dish } from './dish';
import { PhotoUploads } from '../storefront/photo-uploads';
import { FakePhotoUploads } from '../storefront/fake.photo-uploads';
import { MAX_SOURCE_BYTES, MAX_UPLOAD_BYTES, PhotoDownscale } from '../storefront/photo-downscale';
import { FakePhotoDownscale } from '../storefront/fake.photo-downscale';
import { SignedUpload } from '../storefront/signed-upload';
import { provideNotifications } from '../core/notifications/notifications.providers';
import { NotificationsFacade } from '../core/notifications/notifications.facade';

const items: CatalogueItemView[] = [
  { itemId: 'item-1', name: 'Bœuf bourguignon', description: 'Mijoté maison', price: 1300, imageReference: 'v1/items/acme/item-1', allergens: ['gluten', 'milk'] },
];

const serverError = { status: 500, statusText: 'Server Error' };

const anImage = () => new File(['bytes'], 'plat.jpg', { type: 'image/jpeg' });

const signedFor = (publicId: string): SignedUpload => ({
  cloudName: 'test-cloud',
  apiKey: 'test-key',
  signature: `signed(${publicId})`,
  params: {
    timestamp: 1_700_000_000,
    public_id: publicId,
    overwrite: true,
    invalidate: true,
    allowed_formats: 'jpg,png,webp',
    transformation: 'c_limit,w_2000',
    eager: 'c_fill,w_600,h_400,q_auto,f_webp',
  },
});

const ofSize = (bytes: number, name = 'plat.jpg') => {
  const file = new File(['x'], name, { type: 'image/jpeg' });
  Object.defineProperty(file, 'size', { value: bytes });
  return file;
};

describe('Catalogue', () => {
  let facade: CatalogueFacade;
  let httpCtrl: HttpTestingController;
  let uploads: FakePhotoUploads;
  let downscale: FakePhotoDownscale;

  beforeEach(() => {
    uploads = new FakePhotoUploads();
    downscale = new FakePhotoDownscale();
    TestBed.configureTestingModule({
      providers: [
        { provide: Catalogue, useClass: HttpCatalogue },
        { provide: PhotoUploads, useValue: uploads },
        { provide: PhotoDownscale, useValue: downscale },
        provideStore(),
        provideState(catalogueFeature),
        provideEffects(CatalogueEffects),
        provideHttpClientTesting(),
        provideRouter([{ path: 'dashboard/catalogue', children: [] }, { path: 'dashboard', children: [] }]),
        { provide: CatalogueFacade, useClass: StoreCatalogueFacade },
        provideNotifications(),
      ],
    });
    facade = TestBed.inject(CatalogueFacade);
    httpCtrl = TestBed.inject(HttpTestingController);
    onTestFinished(() => httpCtrl.verify());
  });

  it('requests the catalogue when asked to load', () => {
    facade.load();

    const req = httpCtrl.expectOne('/api/catalogue');
    expect(req.request.method).toBe('GET');
  });

  it('shows as loading until the catalogue arrives', () => {
    facade.load();

    httpCtrl.expectOne('/api/catalogue');
    expect(facade.loading()).toBe(true);
  });

  it('exposes the items once loaded', () => {
    facade.load();

    httpCtrl.expectOne('/api/catalogue').flush({ items });

    expect(facade.items()).toEqual(items.map((item) => new Dish(item)));
    expect(facade.loading()).toBe(false);
  });

  it('stops loading and stays empty when the request fails', () => {
    facade.load();

    httpCtrl.expectOne('/api/catalogue').flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.loading()).toBe(false);
    expect(facade.items()).toEqual([]);
  });

  // A second GET would land after an optimistic patch and put the lagging projection
  // back — freshness is the facade's question, not each caller's.
  it('does not ask again while fresh', () => {
    facade.load();
    httpCtrl.expectOne('/api/catalogue').flush({ items });

    facade.load();

    httpCtrl.expectNone('/api/catalogue');
  });

  // Emptiness is a real answer — a brand-new vendor has no items yet — so it must not
  // read as "never fetched" and refetch on every visit.
  it('treats an empty catalogue as fresh', () => {
    facade.load();
    httpCtrl.expectOne('/api/catalogue').flush({ items: [] });

    facade.load();

    httpCtrl.expectNone('/api/catalogue');
  });

  it('says its load failed when the request fails', () => {
    facade.load();

    httpCtrl.expectOne('/api/catalogue').flush(null, serverError);

    expect(facade.failed()).toBe(true);
  });

  it('stops saying its load failed once asked again', () => {
    facade.load();
    httpCtrl.expectOne('/api/catalogue').flush(null, serverError);

    facade.load();

    expect(facade.failed()).toBe(false);
    httpCtrl.expectOne('/api/catalogue').flush({ items });
  });

  // A failed load must not read as fresh, or the carte stays empty for the whole session.
  it('asks again after a failed load', () => {
    facade.load();
    httpCtrl.expectOne('/api/catalogue').flush(null, serverError);

    facade.load();

    httpCtrl.expectOne('/api/catalogue');
  });

  // The add screen is deep-linkable, so an append can land on a cold store; the appended
  // copy is newer than the projection, and a follow-up GET could only clobber it.
  it('does not refetch after an add lands on a cold store', () => {
    facade.addItem({ itemId: 'coq', name: 'Coq au vin', description: '', price: 1500, allergens: [] });
    httpCtrl.expectOne('/api/catalogue').flush(null);

    facade.load();

    httpCtrl.expectNone('/api/catalogue');
  });

  it('uploads an item photo by signing for the item id, then exposes the versioned reference', () => {
    facade.uploadItemPhoto('coq', anImage());

    const signature = httpCtrl.expectOne('/api/catalogue/photo/signature');
    expect(signature.request.method).toBe('POST');
    expect(signature.request.body).toEqual({ itemId: 'coq' });
    expect(facade.photoUploading()).toBe(true);
    signature.flush(signedFor('vendors/acme/items/coq'));

    expect(facade.photoUploading()).toBe(false);
    expect(facade.newPhotoReference()).toBe('v1/vendors/acme/items/coq');
  });

  it('shrinks the photo first and uploads what came back, not the original', () => {
    const original = ofSize(9 * 1024 * 1024, 'original.jpg');
    const shrunk = ofSize(300 * 1024, 'original.jpg');
    downscale.returning(shrunk);

    facade.uploadItemPhoto('coq', original);

    expect(downscale.shrunk).toBe(original);
    httpCtrl.expectOne('/api/catalogue/photo/signature').flush(signedFor('vendors/acme/items/coq'));
    expect(uploads.uploaded).toBe(shrunk);
  });

  it('refuses a source too large to decode without signing anything', () => {
    facade.uploadItemPhoto('coq', ofSize(MAX_SOURCE_BYTES + 1, 'enorme.jpg'));

    httpCtrl.expectNone('/api/catalogue/photo/signature');
    expect(downscale.shrunk).toBeUndefined();
    expect(facade.photoTooLarge()).toBe(true);
    expect(facade.photoUploading()).toBe(false);
  });

  // A photo the browser cannot decode — an iPhone HEIC on Chrome, say — comes back from
  // the downscaler untouched, and may still be over what Cloudinary accepts.
  it('refuses a photo that is still too large once shrinking has had its go', () => {
    const undecodable = ofSize(MAX_UPLOAD_BYTES + 1, 'photo.heic');

    facade.uploadItemPhoto('coq', undecodable);

    httpCtrl.expectNone('/api/catalogue/photo/signature');
    expect(facade.photoTooLarge()).toBe(true);
    expect(facade.photoUploading()).toBe(false);
  });

  it('accepts a source exactly at the decoding limit', () => {
    downscale.returning(ofSize(300 * 1024));

    facade.uploadItemPhoto('coq', ofSize(MAX_SOURCE_BYTES));

    expect(facade.photoTooLarge()).toBe(false);
    httpCtrl.expectOne('/api/catalogue/photo/signature').flush(signedFor('vendors/acme/items/coq'));
  });

  it('accepts a photo exactly at the upload ceiling', () => {
    facade.uploadItemPhoto('coq', ofSize(MAX_UPLOAD_BYTES));

    expect(facade.photoTooLarge()).toBe(false);
    httpCtrl.expectOne('/api/catalogue/photo/signature').flush(signedFor('vendors/acme/items/coq'));
  });

  it('clears a refusal when the next photo is picked', () => {
    facade.uploadItemPhoto('coq', ofSize(MAX_SOURCE_BYTES + 1));
    expect(facade.photoTooLarge()).toBe(true);

    facade.uploadItemPhoto('coq', anImage());

    expect(facade.photoTooLarge()).toBe(false);
    httpCtrl.expectOne('/api/catalogue/photo/signature').flush(signedFor('vendors/acme/items/coq'));
  });

  it('flags an error and stops uploading when signing fails', () => {
    facade.uploadItemPhoto('coq', anImage());

    httpCtrl.expectOne('/api/catalogue/photo/signature').flush(null, serverError);

    expect(facade.photoUploading()).toBe(false);
    expect(facade.photoError()).toBe(true);
    expect(facade.newPhotoReference()).toBe('');
  });

  it('clears a failed upload when the next photo is picked', () => {
    facade.uploadItemPhoto('coq', anImage());
    httpCtrl.expectOne('/api/catalogue/photo/signature').flush(null, serverError);

    facade.uploadItemPhoto('coq', anImage());

    expect(facade.photoError()).toBe(false);
    httpCtrl.expectOne('/api/catalogue/photo/signature').flush(signedFor('vendors/acme/items/coq'));
  });

  describe('a new dish', () => {
    it('starts with no photo staged', () => {
      facade.uploadItemPhoto('coq', anImage());
      httpCtrl.expectOne('/api/catalogue/photo/signature').flush(signedFor('vendors/acme/items/coq'));

      facade.beginItem();

      expect(facade.newPhotoReference()).toBe('');
    });

    it('starts with no failed upload', () => {
      facade.uploadItemPhoto('coq', anImage());
      httpCtrl.expectOne('/api/catalogue/photo/signature').flush(null, serverError);

      facade.beginItem();

      expect(facade.photoError()).toBe(false);
    });

    it('starts with no refused photo', () => {
      facade.uploadItemPhoto('coq', ofSize(MAX_SOURCE_BYTES + 1));

      facade.beginItem();

      expect(facade.photoTooLarge()).toBe(false);
    });

    it('starts with no upload under way', () => {
      facade.uploadItemPhoto('coq', anImage());

      facade.beginItem();

      expect(facade.photoUploading()).toBe(false);
      httpCtrl.expectOne('/api/catalogue/photo/signature').flush(signedFor('vendors/acme/items/coq'));
    });
  });

  it('persists an uploaded photo for an item already in the catalogue, then swaps it optimistically', () => {
    facade.load();
    httpCtrl.expectOne('/api/catalogue').flush({ items });

    facade.uploadItemPhoto('item-1', anImage());
    httpCtrl.expectOne('/api/catalogue/photo/signature').flush(signedFor('vendors/acme/items/item-1'));

    const put = httpCtrl.expectOne('/api/catalogue/item-1/photo');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ imageReference: 'v1/vendors/acme/items/item-1' });
    put.flush(null);

    expect(facade.items()[0].imageReference()).toBe('v1/vendors/acme/items/item-1');
  });

  it('does not persist an uploaded photo for an item not yet in the catalogue', () => {
    facade.uploadItemPhoto('coq', anImage());
    httpCtrl.expectOne('/api/catalogue/photo/signature').flush(signedFor('vendors/acme/items/coq'));

    httpCtrl.expectNone('/api/catalogue/coq/photo');
    expect(facade.newPhotoReference()).toBe('v1/vendors/acme/items/coq');
  });

  it('adds an item, posting its cents price and photo reference, then clears the staged photo', () => {
    facade.uploadItemPhoto('coq', anImage());
    httpCtrl.expectOne('/api/catalogue/photo/signature').flush(signedFor('vendors/acme/items/coq'));

    facade.addItem({
      itemId: 'coq',
      name: 'Coq au vin',
      description: 'Mijoté au vin rouge',
      price: 1500,
      imageReference: 'v1/vendors/acme/items/coq',
      allergens: ['celery', 'sulphites'],
    });

    const req = httpCtrl.expectOne('/api/catalogue');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      itemId: 'coq',
      name: 'Coq au vin',
      description: 'Mijoté au vin rouge',
      price: 1500,
      imageReference: 'v1/vendors/acme/items/coq',
      allergens: ['celery', 'sulphites'],
    });
    req.flush(null);

    expect(facade.newPhotoReference()).toBe('');
  });

  it('shows the added item optimistically on success', () => {
    facade.addItem({ itemId: 'coq', name: 'Coq au vin', description: 'Mijoté', price: 1500, imageReference: 'v1/vendors/acme/items/coq', allergens: ['celery'] });

    httpCtrl.expectOne('/api/catalogue').flush(null);

    expect(facade.items()).toEqual([
      new Dish({ itemId: 'coq', name: 'Coq au vin', description: 'Mijoté', price: 1500, imageReference: 'v1/vendors/acme/items/coq', allergens: ['celery'] }),
    ]);
  });

  it('says the dish was not added when the add fails', () => {
    facade.addItem({ itemId: 'coq', name: 'Coq au vin', description: '', price: 1500, allergens: [] });

    httpCtrl.expectOne('/api/catalogue').flush(null, { status: 400, statusText: 'Bad Request' });

    expect(TestBed.inject(NotificationsFacade).message()).toBe("Le plat n'a pas été ajouté. Veuillez réessayer.");
  });

  it('adds the item at the end of the ones it holds', () => {
    facade.load();
    httpCtrl.expectOne('/api/catalogue').flush({ items });

    facade.addItem({ itemId: 'coq', name: 'Coq au vin', description: '', price: 1500, allergens: [] });
    httpCtrl.expectOne('/api/catalogue').flush(null);

    expect(facade.items().map((dish) => dish.itemId())).toEqual(['item-1', 'coq']);
  });

  it('returns to the catalogue once the item is added', async () => {
    facade.addItem({ itemId: 'coq', name: 'Coq au vin', description: '', price: 1500, allergens: [] });
    httpCtrl.expectOne('/api/catalogue').flush(null);

    await waitFor(() => expect(TestBed.inject(Router).url).toBe('/dashboard/catalogue'));
  });

  it('defaults the optimistic image reference to empty when there is no photo', () => {
    facade.addItem({ itemId: 'coq', name: 'Coq au vin', description: '', price: 1500, allergens: [] });

    httpCtrl.expectOne('/api/catalogue').flush(null);

    expect(facade.items()[0].imageReference()).toBe('');
  });

  it('revises an item, putting its new fields to its item id', () => {
    facade.reviseItem({ itemId: 'item-1', name: 'Bœuf mode', description: 'Version express', price: 1400, allergens: ['eggs'] });

    const req = httpCtrl.expectOne('/api/catalogue/item-1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ name: 'Bœuf mode', description: 'Version express', price: 1400, allergens: ['eggs'] });
    req.flush(null);
  });

  it('replaces the item optimistically on success, keeping its image', () => {
    facade.load();
    httpCtrl.expectOne('/api/catalogue').flush({ items });

    facade.reviseItem({ itemId: 'item-1', name: 'Bœuf mode', description: 'Version express', price: 1400, allergens: ['eggs'] });
    httpCtrl.expectOne('/api/catalogue/item-1').flush(null);

    expect(facade.items()).toEqual([
      new Dish({ itemId: 'item-1', name: 'Bœuf mode', description: 'Version express', price: 1400, imageReference: 'v1/items/acme/item-1', allergens: ['eggs'] }),
    ]);
  });

  it('says the dish was not changed when the revision fails', () => {
    facade.reviseItem({ itemId: 'item-1', name: 'Bœuf mode', description: '', price: 1400, allergens: [] });

    httpCtrl.expectOne('/api/catalogue/item-1').flush(null, { status: 400, statusText: 'Bad Request' });

    expect(TestBed.inject(NotificationsFacade).message()).toBe("Le plat n'a pas été modifié. Veuillez réessayer.");
  });

  it('revises only the item it names', () => {
    const second: CatalogueItemView = { itemId: 'item-2', name: 'Blanquette de veau', description: '', price: 1100, imageReference: '', allergens: null };
    facade.load();
    httpCtrl.expectOne('/api/catalogue').flush({ items: [...items, second] });

    facade.reviseItem({ itemId: 'item-1', name: 'Bœuf mode', description: '', price: 1400, allergens: [] });
    httpCtrl.expectOne('/api/catalogue/item-1').flush(null);

    expect(facade.items()[1]).toEqual(new Dish(second));
  });

  it('revises a dish sold by variant, its variants with it', () => {
    const variants = [{ name: 'Petite', description: '', price: 900 }, { name: 'Grande', description: '', price: 1400 }];
    facade.load();
    httpCtrl.expectOne('/api/catalogue').flush({ items });

    facade.reviseItem({ itemId: 'item-1', name: 'Pizza', description: '', variants, allergens: [] });
    const req = httpCtrl.expectOne('/api/catalogue/item-1');
    expect(req.request.body).toEqual({ name: 'Pizza', description: '', variants, allergens: [] });
    req.flush(null);

    expect(facade.items()[0].pricing().value()).toEqual({ variants: variants.map((variant) => ({ id: variant.name, ...variant })) });
  });

  describe('a variant’s ID', () => {
    const variants = [
      { id: 'petite-id', name: 'Petite', description: '', price: 900 },
      { id: 'grande-id', name: 'Grande', description: '', price: 1400 },
    ];

    it('is sent when a dish is added', () => {
      facade.addItem({ itemId: 'pizza', name: 'Pizza', description: '', variants, allergens: [] });

      const req = httpCtrl.expectOne('/api/catalogue');
      expect(req.request.body.variants).toEqual(variants);
      req.flush(null);
    });

    it('is sent when a dish is revised', () => {
      facade.reviseItem({ itemId: 'item-1', name: 'Pizza', description: '', variants, allergens: [] });

      const req = httpCtrl.expectOne('/api/catalogue/item-1');
      expect(req.request.body.variants).toEqual(variants);
      req.flush(null);
    });

    it('is kept in the catalogue held once a revision is recorded', () => {
      facade.load();
      httpCtrl.expectOne('/api/catalogue').flush({ items });

      facade.reviseItem({ itemId: 'item-1', name: 'Pizza', description: '', variants, allergens: [] });
      httpCtrl.expectOne('/api/catalogue/item-1').flush(null);

      expect(facade.items()[0].variants().map((variant) => variant.id)).toEqual(['petite-id', 'grande-id']);
    });
  });

  it('returns to the catalogue once the item is revised', async () => {
    facade.reviseItem({ itemId: 'item-1', name: 'Bœuf mode', description: '', price: 1400, allergens: [] });
    httpCtrl.expectOne('/api/catalogue/item-1').flush(null);

    await waitFor(() => expect(TestBed.inject(Router).url).toBe('/dashboard/catalogue'));
  });

  it('reorders the items, putting the chosen order to the order route', () => {
    facade.reorderItems(['item-2', 'item-1']);

    const req = httpCtrl.expectOne('/api/catalogue/order');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ itemIds: ['item-2', 'item-1'] });
    req.flush(null);
  });

  it('holds the VAT rates it loads, the usual one and each dish’s own', () => {
    const second: CatalogueItemView = { itemId: 'item-2', name: 'Chaï maison', description: '', price: 350, imageReference: '', allergens: null, vatBasisPoints: 1000 };
    facade.load();

    httpCtrl.expectOne('/api/catalogue').flush({ usualVatBasisPoints: 550, items: [...items, second] });

    expect(facade.vatRates()).toEqual({ usualVatBasisPoints: 550, dishVatBasisPoints: { 'item-2': 1000 } });
  });

  it('sets the VAT rates, putting them to the VAT rates route', () => {
    facade.setVatRates({ usualVatBasisPoints: 550, dishVatBasisPoints: { 'item-2': 1000 } });

    const req = httpCtrl.expectOne('/api/catalogue/vat-rates');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ usualVatBasisPoints: 550, dishVatBasisPoints: { 'item-2': 1000 } });
    req.flush(null);
  });

  it('holds the VAT rates it saved once the api accepts them', () => {
    const second: CatalogueItemView = { itemId: 'item-2', name: 'Chaï maison', description: '', price: 350, imageReference: '', allergens: null };
    facade.load();
    httpCtrl.expectOne('/api/catalogue').flush({ items: [...items, second] });

    facade.setVatRates({ usualVatBasisPoints: 1000, dishVatBasisPoints: { 'item-2': 550 } });
    httpCtrl.expectOne('/api/catalogue/vat-rates').flush(null);

    expect(facade.vatRates()).toEqual({ usualVatBasisPoints: 1000, dishVatBasisPoints: { 'item-2': 550 } });
  });

  it('returns to the dashboard once the VAT rates are saved', async () => {
    facade.setVatRates({ usualVatBasisPoints: 550, dishVatBasisPoints: {} });
    httpCtrl.expectOne('/api/catalogue/vat-rates').flush(null);

    await waitFor(() => expect(TestBed.inject(Router).url).toBe('/dashboard'));
  });

  it('says the VAT rates were not saved when the save fails', () => {
    facade.setVatRates({ usualVatBasisPoints: 550, dishVatBasisPoints: {} });

    httpCtrl.expectOne('/api/catalogue/vat-rates').flush(null, { status: 400, statusText: 'Bad Request' });

    expect(TestBed.inject(NotificationsFacade).message()).toBeDefined();
  });

  it('reorders the items it holds on success', () => {
    const second: CatalogueItemView = { itemId: 'item-2', name: 'Blanquette de veau', description: 'À l\'ancienne', price: 1100, imageReference: 'v1/items/acme/item-2', allergens: null };
    facade.load();
    httpCtrl.expectOne('/api/catalogue').flush({ items: [...items, second] });

    facade.reorderItems(['item-2', 'item-1']);
    httpCtrl.expectOne('/api/catalogue/order').flush(null);

    expect(facade.items()).toEqual([second, ...items].map((item) => new Dish(item)));
  });

  it('says the order was not saved when the reorder fails', () => {
    facade.reorderItems(['item-2', 'item-1']);

    httpCtrl.expectOne('/api/catalogue/order').flush(null, { status: 400, statusText: 'Bad Request' });

    expect(TestBed.inject(NotificationsFacade).message()).toBe("Le nouvel ordre n'a pas été enregistré. Veuillez réessayer.");
  });

  it('returns to the catalogue once the new order is saved', async () => {
    facade.reorderItems(['item-2', 'item-1']);
    httpCtrl.expectOne('/api/catalogue/order').flush(null);

    await waitFor(() => expect(TestBed.inject(Router).url).toBe('/dashboard/catalogue'));
  });

  it('retires an item, deleting it at its item id', () => {
    facade.retireItem('item-1');

    const req = httpCtrl.expectOne('/api/catalogue/item-1');
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
  });

  it('drops the retired item from the ones it holds on success', () => {
    const second: CatalogueItemView = { itemId: 'item-2', name: 'Blanquette de veau', description: 'À l\'ancienne', price: 1100, imageReference: 'v1/items/acme/item-2', allergens: null };
    facade.load();
    httpCtrl.expectOne('/api/catalogue').flush({ items: [...items, second] });

    facade.retireItem('item-1');
    httpCtrl.expectOne('/api/catalogue/item-1').flush(null);

    expect(facade.items()).toEqual([new Dish(second)]);
  });

  it('keeps the item when the deletion fails', () => {
    facade.load();
    httpCtrl.expectOne('/api/catalogue').flush({ items });

    facade.retireItem('item-1');
    httpCtrl.expectOne('/api/catalogue/item-1').flush('nope', serverError);

    expect(facade.items()).toEqual(items.map((item) => new Dish(item)));
  });

  it('says the dish was not deleted when the deletion fails', () => {
    facade.retireItem('item-1');

    httpCtrl.expectOne('/api/catalogue/item-1').flush(null, { status: 400, statusText: 'Bad Request' });

    expect(TestBed.inject(NotificationsFacade).message()).toBe("Le plat n'a pas été supprimé. Veuillez réessayer.");
  });

  it('returns to the catalogue once the item is deleted', async () => {
    facade.retireItem('item-1');
    httpCtrl.expectOne('/api/catalogue/item-1').flush(null);

    await waitFor(() => expect(TestBed.inject(Router).url).toBe('/dashboard/catalogue'));
  });

  it('changes an item photo, putting the reference to its item id', () => {
    facade.changeItemPhoto('item-1', 'v3/items/acme/item-1');

    const req = httpCtrl.expectOne('/api/catalogue/item-1/photo');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ imageReference: 'v3/items/acme/item-1' });
    req.flush(null);
  });

  it('says the photo was not saved when the change fails', () => {
    facade.changeItemPhoto('item-1', 'v3/items/acme/item-1');

    httpCtrl.expectOne('/api/catalogue/item-1/photo').flush(null, { status: 400, statusText: 'Bad Request' });

    expect(TestBed.inject(NotificationsFacade).message()).toBe("La photo du plat n'a pas été enregistrée. Veuillez réessayer.");
  });

  it('swaps only the image of the item it names', () => {
    const second: CatalogueItemView = { itemId: 'item-2', name: 'Blanquette de veau', description: '', price: 1100, imageReference: 'v1/items/acme/item-2', allergens: null };
    facade.load();
    httpCtrl.expectOne('/api/catalogue').flush({ items: [...items, second] });

    facade.changeItemPhoto('item-1', 'v3/items/acme/item-1');
    httpCtrl.expectOne('/api/catalogue/item-1/photo').flush(null);

    expect(facade.items()[1].imageReference()).toBe('v1/items/acme/item-2');
  });

  it('swaps the item image optimistically on success, keeping its other fields', () => {
    facade.load();
    httpCtrl.expectOne('/api/catalogue').flush({ items });

    facade.changeItemPhoto('item-1', 'v3/items/acme/item-1');
    httpCtrl.expectOne('/api/catalogue/item-1/photo').flush(null);

    expect(facade.items()).toEqual([
      new Dish({ itemId: 'item-1', name: 'Bœuf bourguignon', description: 'Mijoté maison', price: 1300, imageReference: 'v3/items/acme/item-1', allergens: ['gluten', 'milk'] }),
    ]);
  });
});
