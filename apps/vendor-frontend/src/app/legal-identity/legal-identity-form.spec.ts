import { screen } from '@testing-library/angular';
import { LegalIdentityFormPageObject, VendorDetails } from './legal-identity-form.page-object';
import { FakeLegalIdentityFacade } from './fake.legal-identity.facade';
import { FakeStorefrontFacade } from '../storefront/fake.storefront.facade';

const SIRET = '73282932000074';
const SIRET_IN_GROUPS = '732 829 320 00074';
const ANOTHER_SIRET = '12345678900015';

// An entrepreneur individuel's details: all the form asks of one but the TVA regime and the médiateur.
const individual: VendorDetails = {
  siret: SIRET,
  legalName: 'Margaux Dupont',
  street: '12 rue des Halles',
  codePostal: '69004',
  town: 'Lyon',
  contactEmail: 'contact@margaux.fr',
  phone: '06 12 34 56 78',
};

describe('LegalIdentityForm', () => {

  it('asks for the storefront on arrival', async () => {
    const storefront = new FakeStorefrontFacade();
    await LegalIdentityFormPageObject.render({ storefront });

    expect(storefront.loaded).toBe(true);
  });
  it('saves the identity of an entrepreneur individuel with their médiateur', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });

    page
      .fillIn(individual)
      .chooseFranchise()
      .enterMediatorName('CM2C')
      .enterMediatorUrl('https://www.cm2c.net')
      .save();

    expect(legalIdentity.savedIdentity).toEqual({
      siret: SIRET,
      legalName: 'Margaux Dupont',
      street: '12 rue des Halles',
      codePostal: '69004',
      town: 'Lyon',
      contactEmail: 'contact@margaux.fr',
      phone: '06 12 34 56 78',
      vatRegime: 'franchise',
      vatNumber: null,
      mediatorName: 'CM2C',
      mediatorUrl: 'https://www.cm2c.net',
      legalForm: null,
      shareCapital: null,
      registryCity: null,
      legalRepresentative: null,
    });
  });

  it('asks for the street, code postal and town', async () => {
    const page = await LegalIdentityFormPageObject.render();

    page.save();

    for (const field of [page.streetField(), page.codePostalField(), page.townField()]) {
      expect(field).toHaveAttribute('aria-invalid', 'true');
      expect(field).toHaveAccessibleDescription();
    }
  });

  it('says a code postal must be five digits, and saves nothing', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });

    page.fillIn({ ...individual, codePostal: '6900' }).chooseFranchise().nameMediator().save();

    expect(page.codePostalField()).toHaveAttribute('aria-invalid', 'true');
    expect(page.codePostalField()).toHaveAccessibleDescription();
    expect(legalIdentity.savedIdentity).toBeUndefined();
  });

  // ADR 0054, amended 2026-12-04: L612-1 binds every sale to a consumer, so a médiateur is required.
  it('will not save without a médiateur, suggesting schemes to join', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });

    page.fillIn(individual).chooseFranchise();

    expect(page.mediatorLink(/cm2c/i)).toHaveAttribute('href', 'https://www.cm2c.net');
    expect(page.mediatorLink(/medicys/i)).toHaveAttribute('href', 'https://www.medicys.fr');
    expect(page.mediatorLink(/ame/i)).toHaveAttribute('href', 'https://www.mediationconso-ame.com');
    page.save();

    expect(legalIdentity.savedIdentity).toBeUndefined();
  });

  it('asks for the recorded identity when opened', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    await LegalIdentityFormPageObject.render({ legalIdentity });

    expect(legalIdentity.loadCalled).toBe(true);
  });

  it('says the mentions légales could not be loaded when they failed to arrive, offering no form', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    legalIdentity.failed.set(true);
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });

    expect(screen.getByText("Vos mentions légales n'ont pas pu être chargées.")).toBeInTheDocument();
    expect(page.querySiretField()).toBeNull();
  });

  it('waits while the mentions légales are still arriving, rather than open a blank form', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    legalIdentity.loading.set(true);
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });

    expect(page.loadingStatus()).toBeInTheDocument();
    expect(page.querySiretField()).toBeNull();
  });

  it('asks for the mentions légales and the storefront again when the vendor retries', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const storefront = new FakeStorefrontFacade();
    legalIdentity.failed.set(true);
    const page = await LegalIdentityFormPageObject.render({ legalIdentity, storefront });
    legalIdentity.loadCalled = false;
    storefront.loaded = false;

    page.retry();

    expect(legalIdentity.loadCalled).toBe(true);
    expect(storefront.loaded).toBe(true);
  });

  it('prefills the form from the recorded identity', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });
    legalIdentity.identity.set({
      siret: SIRET,
      legalName: 'Margaux SARL',
      street: '12 rue des Halles',
      codePostal: '69004',
      town: 'Lyon',
      contactEmail: 'contact@margaux.fr',
      phone: '04 78 00 00 00',
      vatRegime: 'assujetti',
      vatNumber: 'FR44732829320',
      mediatorName: 'CM2C',
      mediatorUrl: 'https://www.cm2c.net',
      legalForm: 'SARL',
      shareCapital: '5 000 €',
      registryCity: 'Lyon',
      legalRepresentative: 'Margaux Dupont',
    });
    page.detectChanges();

    expect(page.siretField()).toHaveValue(SIRET_IN_GROUPS);
    expect(page.legalNameField()).toHaveValue('Margaux SARL');
    expect(page.streetField()).toHaveValue('12 rue des Halles');
    expect(page.codePostalField()).toHaveValue('69004');
    expect(page.townField()).toHaveValue('Lyon');
    expect(page.contactEmailField()).toHaveValue('contact@margaux.fr');
    expect(page.phoneField()).toHaveValue('04 78 00 00 00');
    expect(page.assujettiRadio()).toBeChecked();
    expect(page.mediatorNameField()).toHaveValue('CM2C');
    expect(page.mediatorUrlField()).toHaveValue('https://www.cm2c.net');
    expect(page.companyRadio()).toBeChecked();
    expect(page.legalFormField()).toHaveValue('SARL');
    expect(page.shareCapitalField()).toHaveValue('5 000 €');
    expect(page.registryCityField()).toHaveValue('Lyon');
    expect(page.legalRepresentativeField()).toHaveValue('Margaux Dupont');
  });

  // ADR 0056: its own copy, prefilled from the storefront's.
  it("prefills the phone from the storefront's until an identity is recorded", async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const storefront = new FakeStorefrontFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity, storefront });
    storefront.view.set({
      name: 'La Table de Margaux',
      description: '',
      phone: '06 12 34 56 78',
      imageReference: '',
      subdomain: 'margaux',
      published: true,
      cartePricesVisible: true,
    });
    legalIdentity.identity.set(null);
    page.detectChanges();

    expect(page.phoneField()).toHaveValue('06 12 34 56 78');
  });

  it('takes the storefront\'s phone even when it arrives after the form', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const storefront = new FakeStorefrontFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity, storefront });
    legalIdentity.identity.set(null);
    page.detectChanges();

    storefront.view.set({
      name: 'La Table de Margaux',
      description: '',
      phone: '06 12 34 56 78',
      imageReference: '',
      subdomain: 'margaux',
      published: true,
      cartePricesVisible: true,
    });
    page.detectChanges();

    expect(page.phoneField()).toHaveValue('06 12 34 56 78');
  });

  it('looks the company up once the vendor has typed a valid SIRET', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });

    page.enterSiret('7328293200007').enterSiret('73282932000075').enterSiret('732 829 320 00074');

    expect(legalIdentity.lookedUp).toEqual([SIRET]);
  });

  it('fills in what the registry knows, leaving what the vendor typed', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });
    page.enterContactEmail('contact@margaux.fr').enterSiret(SIRET);

    legalIdentity.company.set({ legalName: 'MARGAUX SARL', street: '12 RUE DES HALLES', codePostal: '69004', town: 'LYON', individual: false });
    page.detectChanges();

    expect(page.siretField()).toHaveValue(SIRET_IN_GROUPS);
    expect(page.legalNameField()).toHaveValue('MARGAUX SARL');
    expect(page.streetField()).toHaveValue('12 RUE DES HALLES');
    expect(page.codePostalField()).toHaveValue('69004');
    expect(page.townField()).toHaveValue('LYON');
    expect(page.contactEmailField()).toHaveValue('contact@margaux.fr');
    expect(page.companyRadio()).toBeChecked();
  });

  it('follows the name of an entrepreneur individuel the registry knows with EI', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });
    page.enterSiret(SIRET);

    legalIdentity.company.set({ legalName: 'MARGAUX DUPONT', street: '12 RUE DES HALLES', codePostal: '69004', town: 'LYON', individual: true });
    page.detectChanges();

    expect(page.legalNameField()).toHaveValue('MARGAUX DUPONT EI');
  });

  it('asks the vendor to type it themselves when the registry finds nothing', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });
    page.enterSiret(SIRET);

    legalIdentity.company.set(null);
    page.detectChanges();

    expect(screen.getByText(/introuvable/i)).toBeVisible();
  });

  it('keeps what the vendor typed when the registry finds nothing', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });
    page.enterLegalName('Margaux Dupont').enterSiret(SIRET);

    legalIdentity.company.set(null);
    page.detectChanges();

    expect(page.legalNameField()).toHaveValue('Margaux Dupont');
  });

  it('shows an entrepreneur individuel none of a société\'s fields', async () => {
    await LegalIdentityFormPageObject.render();

    expect(screen.queryByLabelText(/forme juridique/i)).toBeNull();
  });

  it('leads back to the dashboard', async () => {
    await LegalIdentityFormPageObject.render();

    expect(screen.getByRole('link', { name: /retour/i })).toHaveAttribute('href', '/dashboard');
  });

  it('confirms once the identity is saved', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });

    legalIdentity.saved.set(true);
    page.detectChanges();

    expect(page.status()).toHaveTextContent(/mentions légales enregistrées/i);
  });

  it('says so when the save fails', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });

    legalIdentity.saveFailed.set(true);
    page.detectChanges();

    expect(page.alert()).toHaveTextContent(/l'enregistrement a échoué/i);
  });

  it('says how these details are handled', async () => {
    const page = await LegalIdentityFormPageObject.render();

    expect(page.privacyPolicyLink()).toHaveAttribute('href', 'https://marketmiam.fr/confidentialite-traiteurs');
  });

  it('says what to give as the dénomination, with an example', async () => {
    const page = await LegalIdentityFormPageObject.render();

    expect(page.legalNameField()).toHaveAccessibleDescription();
  });

  it('says the phone is published', async () => {
    const page = await LegalIdentityFormPageObject.render();

    expect(page.phoneField()).toHaveAccessibleDescription(/publié sur votre vitrine/i);
  });

  it('saves what a société owes on top', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });
    page.fillIn(individual).chooseFranchise().nameMediator();

    page.chooseCompany().save();
    expect(legalIdentity.savedIdentity).toBeUndefined();
    page
      .enterLegalForm('SARL')
      .enterShareCapital('5 000 €')
      .enterRegistryCity('Lyon')
      .enterLegalRepresentative('Margaux Dupont')
      .save();

    expect(legalIdentity.savedIdentity).toMatchObject({
      legalForm: 'SARL',
      shareCapital: '5 000 €',
      registryCity: 'Lyon',
      legalRepresentative: 'Margaux Dupont',
    });
  });

  it('sends no société details for an entrepreneur individuel, even once typed', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });
    page
      .fillIn(individual)
      .chooseFranchise()
      .nameMediator()
      .chooseCompany()
      .enterLegalForm('SARL')
      .chooseIndividual();

    page.save();

    expect(legalIdentity.savedIdentity).toMatchObject({
      legalForm: null,
      shareCapital: null,
      registryCity: null,
      legalRepresentative: null,
    });
  });

  it.each([/siret/i, /dénomination/i, /numéro et voie/i, /code postal/i, /^ville$/i, /email de contact/i, /téléphone/i])(
    'will not save without %s',
    async (label) => {
      const legalIdentity = new FakeLegalIdentityFacade();
      const page = await LegalIdentityFormPageObject.render({ legalIdentity });
      page.fillIn(individual).chooseFranchise().nameMediator();

      page.enterIn(label, '  ').save();

      expect(legalIdentity.savedIdentity).toBeUndefined();
    },
  );

  it('asks only a vendor charging VAT for their TVA number', async () => {
    const page = await LegalIdentityFormPageObject.render();
    page.fillIn(individual);
    const askedBeforeARegimeIsChosen = page.queryVatNumberField() !== null;

    page.chooseAssujetti();
    const askedOfAVendorChargingVat = page.queryVatNumberField() !== null;
    page.chooseFranchise();

    expect(askedBeforeARegimeIsChosen).toBe(false);
    expect(askedOfAVendorChargingVat).toBe(true);
    expect(page.queryVatNumberField()).toBeNull();
  });

  it('prefills the TVA number with the one the SIRET gives, in its groups', async () => {
    const page = await LegalIdentityFormPageObject.render();

    page.fillIn(individual).chooseAssujetti();

    expect(page.vatNumberField()).toHaveValue('FR 44 732829320');
  });

  it('has the TVA number follow the SIRET until the vendor types their own, which then stays', async () => {
    const page = await LegalIdentityFormPageObject.render();
    page.fillIn(individual).chooseAssujetti();

    page.enterSiret(ANOTHER_SIRET);
    const followingTheSiret = page.vatNumberField().value;
    page.enterVatNumber('FR1A123456789').enterSiret(SIRET);

    expect(followingTheSiret).toBe('FR 32 123456789');
    expect(page.vatNumberField()).toHaveValue('FR 1A 123456789');
  });

  it('reopens a saved identity with the TVA number it recorded', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });

    legalIdentity.identity.set({ ...individual, vatRegime: 'assujetti', vatNumber: 'FR1A732829320', mediatorName: 'CM2C', mediatorUrl: 'https://www.cm2c.net', legalForm: null, shareCapital: null, registryCity: null, legalRepresentative: null });
    page.detectChanges();

    expect(page.vatNumberField()).toHaveValue('FR 1A 732829320');
  });

  it('saves the TVA number of a vendor charging VAT without its spaces, and none under the franchise', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });

    page.fillIn(individual).chooseAssujetti().nameMediator().save();
    const savedChargingVat = legalIdentity.savedIdentity?.vatNumber;
    page.chooseFranchise().save();

    expect(savedChargingVat).toBe('FR44732829320');
    expect(legalIdentity.savedIdentity?.vatNumber).toBeNull();
  });

  it.each([
    ['a digit short', 'FR4473282932'],
    ['of another SIREN', 'FR44732829321'],
    ['emptied', ''],
  ])('flags a TVA number %s when the vendor tries to save, and saves nothing', async (_, vatNumber) => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });

    page.fillIn(individual).chooseAssujetti().nameMediator().enterVatNumber(vatNumber).save();

    expect(page.vatNumberField()).toHaveAttribute('aria-invalid', 'true');
    expect(page.vatNumberField()).toHaveAccessibleDescription();
    expect(legalIdentity.savedIdentity).toBeUndefined();
  });

  it('will not save without a TVA regime', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });
    page.fillIn(individual).nameMediator();

    page.save();

    expect(legalIdentity.savedIdentity).toBeUndefined();
  });

  it('lets the vendor press Enregistrer before the mentions légales are complete, saying nothing under it', async () => {
    const page = await LegalIdentityFormPageObject.render();

    expect(page.saveButton()).toBeEnabled();
    expect(page.saveButton()).not.toHaveAttribute('aria-describedby');
  });

  it.each([
    ['left blank', ''],
    ['with a wrong check digit', '73282932000075'],
    ['of thirteen digits, even when its check digit fits', '7328293200000'],
  ])('flags a SIRET %s when the vendor tries to save', async (_case, siret) => {
    const page = await LegalIdentityFormPageObject.render();

    page.fillIn({ ...individual, siret }).save();

    expect(page.siretField()).toHaveAttribute('aria-invalid', 'true');
    expect(page.siretField()).toHaveAccessibleDescription("Ce SIRET n'est pas valide : vérifiez les 14 chiffres.");
  });

  it('stops flagging the SIRET once the vendor changes it, until they try again', async () => {
    const page = await LegalIdentityFormPageObject.render();
    page.fillIn({ ...individual, siret: '73282932000075' }).save();

    page.enterSiret('7328293200007');

    expect(page.siretField()).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText(/ce siret n'est pas valide/i)).toBeNull();
  });

  it.each([
    [/dénomination/i, 'La dénomination est requise.'],
    [/numéro et voie/i, 'Le numéro et la voie sont requis.'],
    [/code postal/i, 'Saisissez les cinq chiffres du code postal.'],
    [/^ville$/i, 'La ville est requise.'],
    [/email de contact/i, "L'email de contact est requis."],
    [/téléphone/i, 'Le téléphone est requis.'],
    [/forme juridique/i, 'La forme juridique est requise.'],
    [/capital social/i, 'Le capital social est requis.'],
    [/ville du greffe/i, 'La ville du greffe est requise.'],
    [/représentant légal/i, 'Le représentant légal est requis.'],
    [/nom du médiateur/i, 'Le nom du médiateur est requis.'],
  ])('flags %s left blank when the vendor tries to save', async (label, message) => {
    const page = await LegalIdentityFormPageObject.render();
    page
      .fillIn(individual)
      .chooseFranchise()
      .nameMediator()
      .chooseCompany()
      .enterLegalForm('SARL')
      .enterShareCapital('5 000 €')
      .enterRegistryCity('Lyon')
      .enterLegalRepresentative('Margaux Dupont');

    page.enterIn(label, '  ').save();

    expect(page.field(label)).toHaveAttribute('aria-invalid', 'true');
    expect(page.field(label)).toHaveAccessibleDescription(message);
  });

  it('flags the médiateur\'s site left blank when the vendor tries to save', async () => {
    const page = await LegalIdentityFormPageObject.render();

    page.fillIn(individual).chooseFranchise().enterMediatorName('CM2C').save();

    expect(page.mediatorUrlField()).toHaveAttribute('aria-invalid', 'true');
    expect(page.mediatorUrlField()).toHaveAccessibleDescription('Le site du médiateur est requis.');
  });

  it('flags the TVA regime when the vendor tries to save without choosing one', async () => {
    const page = await LegalIdentityFormPageObject.render();

    page.fillIn(individual).nameMediator().save();

    expect(page.vatRegimeGroup()).toHaveAccessibleDescription('Choisissez votre régime de TVA.');
  });

  it('leaves a SIRET it cannot take unflagged until the vendor tries to save', async () => {
    const page = await LegalIdentityFormPageObject.render();

    page.enterSiret('73282932000075').leaveSiret();

    expect(page.siretField()).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText(/ce siret n'est pas valide/i)).toBeNull();
  });

  it.each([/forme juridique/i, /capital social/i, /ville du greffe/i, /représentant légal/i])(
    'will not save a société without %s',
    async (label) => {
      const legalIdentity = new FakeLegalIdentityFacade();
      const page = await LegalIdentityFormPageObject.render({ legalIdentity });
      page
        .fillIn(individual)
        .chooseFranchise()
        .nameMediator()
        .chooseCompany()
        .enterLegalForm('SARL')
        .enterShareCapital('5 000 €')
        .enterRegistryCity('Lyon')
        .enterLegalRepresentative('Margaux Dupont');

      page.enterIn(label, '  ').save();

      expect(legalIdentity.savedIdentity).toBeUndefined();
    },
  );

  it('will not save a médiateur\'s site without its name', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });

    page.fillIn(individual).chooseFranchise().enterMediatorUrl('https://www.cm2c.net');

    page.save();

    expect(legalIdentity.savedIdentity).toBeUndefined();
  });

  it('saves the digits of a SIRET typed with spaces', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });
    page.fillIn(individual).chooseFranchise().enterSiret(SIRET_IN_GROUPS).nameMediator();

    page.save();

    expect(legalIdentity.savedIdentity?.siret).toBe(SIRET);
  });

  it('will not save a médiateur named without its site', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });

    page.fillIn(individual).chooseFranchise().enterMediatorName('CM2C');

    page.save();

    expect(legalIdentity.savedIdentity).toBeUndefined();
  });

  it('saves a médiateur\'s site typed without its https:// with it', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });

    page.fillIn(individual).chooseFranchise().enterMediatorName('CM2C').enterMediatorUrl('www.cm2c.net').save();

    expect(legalIdentity.savedIdentity?.mediatorUrl).toBe('https://www.cm2c.net');
  });

  it('flags a médiateur\'s site that is no web address, and saves nothing', async () => {
    const legalIdentity = new FakeLegalIdentityFacade();
    const page = await LegalIdentityFormPageObject.render({ legalIdentity });

    page.fillIn(individual).chooseFranchise().enterMediatorName('CM2C').enterMediatorUrl('cm2c point net').save();

    expect(page.mediatorUrlField()).toHaveAttribute('aria-invalid', 'true');
    expect(legalIdentity.savedIdentity).toBeUndefined();
  });

  it('shows a SIRET in its groups as the vendor types it', async () => {
    const page = await LegalIdentityFormPageObject.render();

    page.enterSiret('99999999900017');

    expect(page.siretField().value).toBe('999 999 999 00017');
  });
});
