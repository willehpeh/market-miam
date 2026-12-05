import { screen } from '@testing-library/angular';
import { StorefrontFormPageObject } from './storefront-form.page-object';
import { FakeStorefrontFacade } from './fake.storefront.facade';

describe('StorefrontForm', () => {

  it('asks for the storefront on arrival', async () => {
    const storefront = new FakeStorefrontFacade();
    await StorefrontFormPageObject.render({ storefront });

    expect(storefront.loaded).toBe(true);
  });
  it('says the vitrine could not be loaded when it failed to arrive, offering no form', async () => {
    const storefront = new FakeStorefrontFacade();
    storefront.failed.set(true);
    const page = await StorefrontFormPageObject.render({ storefront });

    expect(screen.getByText("Votre vitrine n'a pas pu être chargée.")).toBeInTheDocument();
    expect(page.queryNameField()).toBeNull();
  });

  it('waits while the vitrine is still arriving, rather than open a blank form', async () => {
    const storefront = new FakeStorefrontFacade();
    storefront.loading.set(true);
    const page = await StorefrontFormPageObject.render({ storefront });

    expect(page.loadingStatus()).toBeInTheDocument();
    expect(page.queryNameField()).toBeNull();
  });

  it('asks for the vitrine again when the vendor retries', async () => {
    const storefront = new FakeStorefrontFacade();
    storefront.failed.set(true);
    const page = await StorefrontFormPageObject.render({ storefront });
    storefront.loaded = false;

    page.retry();

    expect(storefront.loaded).toBe(true);
  });

  it('prefills the form from the current storefront', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await StorefrontFormPageObject.render({ storefront });
    storefront.view.set({
      name: 'La Table de Margaux',
      description: 'Cuisine de marché',
      phone: '06 12 34 56 78',
      imageReference: '',
      subdomain: null,
      published: false,
      cartePricesVisible: true,
    });
    page.detectChanges();

    expect(page.nameField()).toHaveValue('La Table de Margaux');
    expect(page.descriptionField()).toHaveValue('Cuisine de marché');
    expect(page.phoneField()).toHaveValue('06 12 34 56 78');
  });

  it('saves the name, description and phone the vendor enters', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await StorefrontFormPageObject.render({ storefront });

    page
      .enterName('La Table de Margaux')
      .enterDescription('Cuisine de marché')
      .enterPhone('06 12 34 56 78')
      .save();

    expect(storefront.savedInfo).toEqual({
      name: 'La Table de Margaux',
      description: 'Cuisine de marché',
      phone: '06 12 34 56 78',
    });
  });

  it('lets the vendor leave the optional phone empty', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await StorefrontFormPageObject.render({ storefront });

    page.enterName('La Table de Margaux').save();

    expect(page.phoneField()).toBeEnabled();
    expect(storefront.savedInfo).toEqual({ name: 'La Table de Margaux', description: '', phone: '' });
  });

  it('lets the vendor press Enregistrer before the stand has a name', async () => {
    const page = await StorefrontFormPageObject.render();

    expect(page.saveButton()).toBeEnabled();
    expect(page.saveButton()).not.toHaveAttribute('aria-describedby');
  });

  it('saves nothing without a stand name', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await StorefrontFormPageObject.render({ storefront });

    page.enterDescription('Cuisine de saison').save();

    expect(storefront.savedInfo).toBeUndefined();
  });

  it('flags the name when the vendor tries to save without one', async () => {
    const page = await StorefrontFormPageObject.render();

    page.save();

    expect(page.nameField()).toHaveAttribute('aria-invalid', 'true');
    expect(page.nameField()).toHaveAccessibleDescription('Le nom du stand est requis.');
  });

  it('stops flagging the name once the vendor gives one', async () => {
    const page = await StorefrontFormPageObject.render();

    page.save().enterName('La Table de Margaux');

    expect(screen.queryByText(/nom du stand est requis/i)).not.toBeInTheDocument();
    expect(page.nameField()).not.toHaveAttribute('aria-invalid', 'true');
  });

  it.each([
    { published: false, state: 'not yet published' },
    { published: true, state: 'already published' },
  ])('lets the vendor save changes when the storefront is $state', async ({ published }) => {
    const storefront = new FakeStorefrontFacade();
    const page = await StorefrontFormPageObject.render({ storefront });
    storefront.view.set({
      name: 'La Table de Margaux',
      description: 'Cuisine de marché',
      phone: '',
      imageReference: '',
      subdomain: published ? 'margaux' : null,
      published,
      cartePricesVisible: true,
    });
    page.detectChanges();

    page.enterDescription('Cuisine de saison').save();

    expect(storefront.savedInfo).toEqual({
      name: 'La Table de Margaux',
      description: 'Cuisine de saison',
      phone: '',
    });
  });

  it('leaves a blank name unflagged until the vendor tries to save', async () => {
    const page = await StorefrontFormPageObject.render();

    page.leaveNameBlank();

    expect(screen.queryByText(/nom du stand est requis/i)).not.toBeInTheDocument();
    expect(page.nameField()).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('uploads the photo the vendor picks', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await StorefrontFormPageObject.render({ storefront });
    const file = new File(['bytes'], 'stand.jpg', { type: 'image/jpeg' });

    page.choosePhoto(file);

    expect(storefront.uploadedFile).toBe(file);
  });

  it('rejects a photo larger than 10 Mo without uploading it', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await StorefrontFormPageObject.render({ storefront });
    const big = new File(['x'], 'huge.jpg', { type: 'image/jpeg' });
    Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 });

    page.choosePhoto(big);

    expect(storefront.uploadedFile).toBeUndefined();
    expect(screen.getByText(/10 Mo/i)).toBeVisible();
  });

  it('accepts a photo of exactly 10 Mo', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await StorefrontFormPageObject.render({ storefront });
    const limit = new File(['x'], 'limit.jpg', { type: 'image/jpeg' });
    Object.defineProperty(limit, 'size', { value: 10 * 1024 * 1024 });

    page.choosePhoto(limit);

    expect(storefront.uploadedFile).toBe(limit);
  });

  it('stops warning about the size once the vendor picks a lighter photo', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await StorefrontFormPageObject.render({ storefront });
    const big = new File(['x'], 'huge.jpg', { type: 'image/jpeg' });
    Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 });
    page.choosePhoto(big);

    page.choosePhoto(new File(['bytes'], 'stand.jpg', { type: 'image/jpeg' }));

    expect(screen.queryByText(/10 Mo/i)).not.toBeInTheDocument();
  });

  it('shows an uploading state while the photo is sent', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await StorefrontFormPageObject.render({ storefront });
    storefront.coverPhotoUploading.set(true);
    page.detectChanges();

    expect(page.uploadingStatus()).toBeInTheDocument();
    expect(page.addPhotoButton()).toBeDisabled();
  });

  it('previews the stored cover photo', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await StorefrontFormPageObject.render({ storefront });
    storefront.view.set({ name: '', description: '', phone: '', imageReference: 'storefronts/acme/cover-photo', subdomain: null, published: false, cartePricesVisible: true });
    page.detectChanges();

    expect(page.photo()).toHaveAttribute(
      'src',
      'https://res.cloudinary.com/test-cloud/image/upload/c_fill,w_400,h_300/storefronts/acme/cover-photo',
    );
  });

  it('offers to change the photo once there is one', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await StorefrontFormPageObject.render({ storefront });
    storefront.view.set({ name: '', description: '', phone: '', imageReference: 'storefronts/acme/cover-photo', subdomain: null, published: false, cartePricesVisible: true });
    page.detectChanges();

    expect(page.changePhotoButton()).toBeInTheDocument();
  });

  it('confirms the save with a status message', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await StorefrontFormPageObject.render({ storefront });
    storefront.saved.set(true);
    await page.detectChanges().whenStable();

    expect(page.status()).toHaveTextContent(/informations sauvegardées/i);
  });

  it('shows an error when the photo upload fails', async () => {
    const storefront = new FakeStorefrontFacade();
    const page = await StorefrontFormPageObject.render({ storefront });
    storefront.coverPhotoError.set(true);
    page.detectChanges();

    expect(screen.getByText(/échoué/i)).toBeVisible();
  });
});
