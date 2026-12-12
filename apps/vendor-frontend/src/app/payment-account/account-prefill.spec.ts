import { LegalIdentityView } from '../legal-identity/legal-identity';
import { AccountPrefill } from './account-prefill';

const identity: LegalIdentityView = {
  siret: '73282932000074',
  legalName: 'Chez Marie SARL',
  address: '12 rue des Halles, 92330 Sceaux',
  contactEmail: 'contact@chez-marie.fr',
  phone: '06 12 34 56 78',
  vatRegime: 'assujetti',
  mediatorName: null,
  mediatorUrl: null,
  legalForm: 'SARL',
  shareCapital: '1000',
  registryCity: 'Nanterre',
  legalRepresentative: 'Marie Dupont',
};

const NamedAccountPrefill = AccountPrefill as unknown as new (
  identity: LegalIdentityView,
  storefrontName: string,
) => AccountPrefill;

function detailsOf(identity: LegalIdentityView, storefrontName = 'Le Comptoir de Marie') {
  return new NamedAccountPrefill(identity, storefrontName).details();
}

describe('AccountPrefill', () => {
  it('prefills a company for mentions légales with a legal form', () => {
    expect(detailsOf(identity)).toMatchObject({ entity: 'company' });
  });

  it('prefills an individual for mentions légales without a legal form', () => {
    expect(detailsOf({ ...identity, legalForm: null })).toMatchObject({ entity: 'individual' });
  });

  it('prefills a company with its legal name', () => {
    expect(detailsOf(identity)).toMatchObject({ legalName: 'Chez Marie SARL' });
  });

  it('prefills an individual without their name, which Stripe asks for', () => {
    expect(detailsOf({ ...identity, legalForm: null })).toMatchObject({ legalName: null });
  });

  it('prefills the SIREN, the SIRET’s first nine digits', () => {
    expect(detailsOf(identity)).toMatchObject({ siren: '732829320' });
  });

  it('prefills the contact email', () => {
    expect(detailsOf(identity)).toMatchObject({ contactEmail: 'contact@chez-marie.fr' });
  });

  it.each(['06 12 34 56 78', '06.12.34.56.78', '06-12-34-56-78', '0612345678'])(
    'prefills the French phone %s in its international form',
    (phone) => {
      expect(detailsOf({ ...identity, phone })).toMatchObject({ phone: '+33612345678' });
    },
  );

  it.each([
    ['+33 6 12 34 56 78', '+33612345678'],
    ['+32 470 12 34 56', '+32470123456'],
  ])('prefills the phone %s, already international, without its separators', (phone, international) => {
    expect(detailsOf({ ...identity, phone })).toMatchObject({ phone: international });
  });

  it.each(['061234567', '06123456789', '1612345678', '+33 6 12 AB'])(
    'leaves out the phone %s, for Stripe to ask',
    (phone) => {
      expect(detailsOf({ ...identity, phone })).toMatchObject({ phone: null });
    },
  );

  it('prefills the storefront’s name as the name Stripe shows', () => {
    expect(detailsOf(identity, 'Le Comptoir de Marie')).toMatchObject({ displayName: 'Le Comptoir de Marie' });
  });
});
