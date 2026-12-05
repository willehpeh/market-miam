import { onTestFinished } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideState, provideStore } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Storefront } from './storefront';
import { HttpStorefront } from './http.storefront';
import { storefrontFeature } from './storefront.state';
import { StorefrontEffects, STOREFRONT_RETRY } from './storefront.effects';
import { StorefrontFacade } from './storefront.facade';
import { StoreStorefrontFacade } from './store.storefront.facade';
import { PhotoUploads } from './photo-uploads';
import { FakePhotoUploads } from './fake.photo-uploads';
import { SignedUpload } from './signed-upload';
import { provideNotifications } from '../core/notifications/notifications.providers';
import { NotificationsFacade } from '../core/notifications/notifications.facade';

const ACME = { name: 'Acme Bakery', description: 'Fresh bread daily', phone: '', imageReference: '', subdomain: null, published: false, cartePricesVisible: true };

const notFound = { status: 404, statusText: 'Not Found' };

const serverError = { status: 500, statusText: 'Server Error' };

const SIGNED: SignedUpload = {
  cloudName: 'test-cloud',
  apiKey: 'test-key',
  signature: 'sig-123',
  params: {
    timestamp: 1_700_000_000,
    public_id: 'vendors/acme/storefront/cover-photo',
    overwrite: true,
    invalidate: true,
    allowed_formats: 'jpg,png,webp',
    transformation: 'c_limit,w_2000',
    eager: 'c_fill,w_400,h_300',
  },
};

const anImage = () => new File(['bytes'], 'stand.jpg', { type: 'image/jpeg' });

const macrotask = () => new Promise((resolve) => setTimeout(resolve, 5));

describe('Storefront', () => {
  let facade: StorefrontFacade;
  let httpCtrl: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: Storefront, useClass: HttpStorefront },
        { provide: PhotoUploads, useClass: FakePhotoUploads },
        provideStore(),
        provideState(storefrontFeature),
        provideEffects(StorefrontEffects),
        provideHttpClientTesting(),
        { provide: StorefrontFacade, useClass: StoreStorefrontFacade },
        { provide: STOREFRONT_RETRY, useValue: { delayMs: 0, maxAttempts: 1 } },
        provideNotifications(),
      ],
    });
    facade = TestBed.inject(StorefrontFacade);
    httpCtrl = TestBed.inject(HttpTestingController);
    onTestFinished(() => httpCtrl.verify());
  });

  // Every screen that reads the storefront asks for it, as the catalogue's readers ask for
  // theirs.
  it('asks for the storefront through its facade', () => {
    facade.load();

    expect(httpCtrl.expectOne('/api/storefront').request.method).toBe('GET');
  });

  // The sign-in asks first and the screens after it ask again, so only an unknown storefront
  // is fetched: a re-GET could put a projection that lags a save back over it.
  it('does not ask again once it holds the storefront', () => {
    facade.load();
    httpCtrl.expectOne('/api/storefront').flush(ACME);

    facade.load();

    httpCtrl.expectNone('/api/storefront');
  });

  it('does not ask again while it is already asking', () => {
    facade.load();
    facade.load();

    httpCtrl.expectOne('/api/storefront').flush(ACME);
  });

  it('shows as loading until the view arrives', () => {
    facade.load();

    httpCtrl.expectOne('/api/storefront');
    expect(facade.loading()).toBe(true);
  });

  it('exposes the view once loaded', () => {
    facade.load();

    httpCtrl.expectOne('/api/storefront').flush(ACME);

    expect(facade.view()).toEqual(ACME);
    expect(facade.loading()).toBe(false);
  });

  it('reports a storefront the server calls published as published', () => {
    facade.load();

    httpCtrl.expectOne('/api/storefront').flush({ ...ACME, published: true });

    expect(facade.published()).toBe(true);
  });

  it('gives the vitrine its address under the storefronts\' domain once it has a subdomain', () => {
    facade.load();

    httpCtrl.expectOne('/api/storefront').flush({ ...ACME, subdomain: 'acme' });

    expect(facade.address()?.href()).toBe('https://acme.marketmiam.fr');
    expect(facade.address()?.label()).toBe('acme.marketmiam.fr');
  });

  it('has no address before an operator assigns a subdomain', () => {
    facade.load();

    httpCtrl.expectOne('/api/storefront').flush(ACME);

    expect(facade.address()).toBeNull();
  });

  it('retries after a 404 and loads once the storefront is projected', async () => {
    facade.load();

    httpCtrl.expectOne('/api/storefront').flush(null, notFound);
    await macrotask();
    httpCtrl.expectOne('/api/storefront').flush(ACME);

    expect(facade.view()).toEqual(ACME);
    expect(facade.loading()).toBe(false);
  });

  it('gives up and reports no view once retries are exhausted', async () => {
    facade.load();

    httpCtrl.expectOne('/api/storefront').flush(null, notFound);
    await macrotask();
    httpCtrl.expectOne('/api/storefront').flush(null, notFound);

    expect(facade.loading()).toBe(false);
    expect(facade.view()).toBeUndefined();
  });

  it('stops loading without retrying on a non-404 error', () => {
    facade.load();

    httpCtrl.expectOne('/api/storefront').flush(null, { status: 500, statusText: 'Server Error' });

    expect(facade.loading()).toBe(false);
    expect(facade.view()).toBeUndefined();
  });

  it('says its load failed when the request fails', () => {
    facade.load();

    httpCtrl.expectOne('/api/storefront').flush(null, serverError);

    expect(facade.failed()).toBe(true);
  });

  it('stops saying its load failed once asked again', () => {
    facade.load();
    httpCtrl.expectOne('/api/storefront').flush(null, serverError);

    facade.load();

    expect(facade.failed()).toBe(false);
    httpCtrl.expectOne('/api/storefront').flush(ACME);
  });

  it('sends the edited storefront information', () => {
    facade.save('La Table de Margaux', 'Cuisine de marché, mijotée maison.', '06 12 34 56 78');

    const req = httpCtrl.expectOne('/api/storefront');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      name: 'La Table de Margaux',
      description: 'Cuisine de marché, mijotée maison.',
      phone: '06 12 34 56 78',
    });
    req.flush(null);
  });

  it('says the information was not saved when the save fails', () => {
    facade.save('La Table de Margaux', '', '');

    httpCtrl.expectOne('/api/storefront').flush(null, { status: 400, statusText: 'Bad Request' });

    expect(TestBed.inject(NotificationsFacade).message()).toBe("Les informations de la vitrine n'ont pas été enregistrées. Veuillez réessayer.");
  });

  it('reflects the saved information optimistically without re-fetching, keeping the photo', () => {
    facade.load();
    httpCtrl.expectOne('/api/storefront').flush({ ...ACME, imageReference: 'v1/acme/cover' });

    facade.save('La Table de Margaux', 'Cuisine de marché', '06 12 34 56 78');
    httpCtrl.expectOne('/api/storefront').flush(null);

    expect(facade.view()).toEqual({
      name: 'La Table de Margaux',
      description: 'Cuisine de marché',
      phone: '06 12 34 56 78',
      imageReference: 'v1/acme/cover',
      subdomain: null,
      published: false,
      cartePricesVisible: true,
    });
    expect(facade.saved()).toBe(true);
  });

  it('holds a save made before the storefront has loaded, with a new storefront\'s defaults', () => {
    facade.save('La Table de Margaux', 'Cuisine de marché', '06 12 34 56 78');
    httpCtrl.expectOne('/api/storefront').flush(null);

    expect(facade.view()).toEqual({
      name: 'La Table de Margaux',
      description: 'Cuisine de marché',
      phone: '06 12 34 56 78',
      imageReference: '',
      subdomain: null,
      published: false,
      cartePricesVisible: true,
    });
  });

  it('uploads a cover photo by signing, uploading to Cloudinary, then persisting the reference', () => {
    facade.load();
    httpCtrl.expectOne('/api/storefront').flush(ACME);

    facade.uploadCoverPhoto(anImage());

    const signature = httpCtrl.expectOne('/api/storefront/cover-photo/signature');
    expect(signature.request.method).toBe('POST');
    expect(facade.coverPhotoUploading()).toBe(true);
    signature.flush(SIGNED);

    const persist = httpCtrl.expectOne('/api/storefront/cover-photo');
    expect(persist.request.method).toBe('PUT');
    expect(persist.request.body).toEqual({ version: 1 });
    persist.flush(null);

    expect(facade.coverPhotoUploading()).toBe(false);
    expect(facade.view()?.imageReference).toBe('v1/vendors/acme/storefront/cover-photo');
  });

  it('flags an error and stops uploading when signing fails', () => {
    facade.uploadCoverPhoto(anImage());

    httpCtrl.expectOne('/api/storefront/cover-photo/signature').flush(null, serverError);

    expect(facade.coverPhotoUploading()).toBe(false);
    expect(facade.coverPhotoError()).toBe(true);
  });

  it('flags an error when persisting the uploaded reference fails', () => {
    facade.uploadCoverPhoto(anImage());

    httpCtrl.expectOne('/api/storefront/cover-photo/signature').flush(SIGNED);
    httpCtrl.expectOne('/api/storefront/cover-photo').flush(null, serverError);

    expect(facade.coverPhotoUploading()).toBe(false);
    expect(facade.coverPhotoError()).toBe(true);
  });

  it('forgets a failed upload once the vendor tries again', () => {
    facade.uploadCoverPhoto(anImage());
    httpCtrl.expectOne('/api/storefront/cover-photo/signature').flush(null, serverError);

    facade.uploadCoverPhoto(anImage());

    expect(facade.coverPhotoError()).toBe(false);
    httpCtrl.expectOne('/api/storefront/cover-photo/signature').flush(SIGNED);
    httpCtrl.expectOne('/api/storefront/cover-photo').flush(null);
  });

  it('publishes the storefront', () => {
    facade.publish();

    const req = httpCtrl.expectOne('/api/storefront/publish');
    expect(req.request.method).toBe('POST');
    req.flush(null);
  });

  it('shows as publishing until the request resolves', () => {
    facade.publish();

    const req = httpCtrl.expectOne('/api/storefront/publish');
    expect(facade.publishing()).toBe(true);
    req.flush(null);

    expect(facade.publishing()).toBe(false);
  });

  it('marks the loaded storefront published on success', () => {
    facade.load();
    httpCtrl.expectOne('/api/storefront').flush(ACME);

    facade.publish();
    httpCtrl.expectOne('/api/storefront/publish').flush(null);

    expect(facade.published()).toBe(true);
    expect(facade.publishError()).toBe(false);
  });

  it('flags an error and stops publishing when the storefront is not ready', () => {
    facade.load();
    httpCtrl.expectOne('/api/storefront').flush(ACME);

    facade.publish();
    httpCtrl.expectOne('/api/storefront/publish').flush(null, { status: 400, statusText: 'Bad Request' });

    expect(facade.publishing()).toBe(false);
    expect(facade.published()).toBe(false);
    expect(facade.publishError()).toBe(true);
  });

  it('forgets a failed publish once the vendor tries again', () => {
    facade.publish();
    httpCtrl.expectOne('/api/storefront/publish').flush(null, { status: 400, statusText: 'Bad Request' });

    facade.publish();

    expect(facade.publishError()).toBe(false);
    httpCtrl.expectOne('/api/storefront/publish').flush(null);
  });

  describe('carte prices', () => {
    const loaded = () => {
      facade.load();
      httpCtrl.expectOne('/api/storefront').flush(ACME);
    };

    it('tells the server the vendor has hidden them', () => {
      loaded();

      facade.setCartePricesVisible(false);

      const req = httpCtrl.expectOne('/api/storefront/carte-prices');
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ visible: false });
      req.flush(null);
    });

    // Optimistic, unlike the price editor's form: a boolean carries its own previous value,
    // so the rollback needs nothing held aside. The switch answers the tap, not the network.
    it('flips the view before the server answers', () => {
      loaded();

      facade.setCartePricesVisible(false);

      expect(facade.view()?.cartePricesVisible).toBe(false);
      httpCtrl.expectOne('/api/storefront/carte-prices').flush(null);
    });

    it('puts the choice back when the write fails', () => {
      loaded();
      facade.setCartePricesVisible(false);

      httpCtrl.expectOne('/api/storefront/carte-prices').flush(null, serverError);

      expect(facade.view()?.cartePricesVisible).toBe(true);
    });

    it('shows them again when the vendor turns them back on', () => {
      loaded();
      facade.setCartePricesVisible(false);
      httpCtrl.expectOne('/api/storefront/carte-prices').flush(null);

      facade.setCartePricesVisible(true);

      const req = httpCtrl.expectOne('/api/storefront/carte-prices');
      expect(req.request.body).toEqual({ visible: true });
      expect(facade.view()?.cartePricesVisible).toBe(true);
      req.flush(null);
    });
  });
});
