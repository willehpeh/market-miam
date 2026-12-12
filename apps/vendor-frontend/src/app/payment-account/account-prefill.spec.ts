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

describe('AccountPrefill', () => {
  it('prefills a company for mentions légales with a legal form', () => {
    expect(new AccountPrefill(identity).details()).toMatchObject({ entity: 'company' });
  });

  it('prefills an individual for mentions légales without a legal form', () => {
    expect(new AccountPrefill({ ...identity, legalForm: null }).details()).toMatchObject({ entity: 'individual' });
  });

  it('prefills a company with its legal name', () => {
    expect(new AccountPrefill(identity).details()).toMatchObject({ legalName: 'Chez Marie SARL' });
  });

  it('prefills an individual without their name, which Stripe asks for', () => {
    expect(new AccountPrefill({ ...identity, legalForm: null }).details()).toMatchObject({ legalName: null });
  });

  it('prefills the SIREN, the SIRET’s first nine digits', () => {
    expect(new AccountPrefill(identity).details()).toMatchObject({ siren: '732829320' });
  });

  it('prefills the contact email', () => {
    expect(new AccountPrefill(identity).details()).toMatchObject({ contactEmail: 'contact@chez-marie.fr' });
  });

  it.each(['06 12 34 56 78', '06.12.34.56.78', '06-12-34-56-78', '0612345678'])(
    'prefills the French phone %s in its international form',
    (phone) => {
      expect(new AccountPrefill({ ...identity, phone }).details()).toMatchObject({ phone: '+33612345678' });
    },
  );

  it.each([
    ['+33 6 12 34 56 78', '+33612345678'],
    ['+32 470 12 34 56', '+32470123456'],
  ])('prefills the phone %s, already international, without its separators', (phone, international) => {
    expect(new AccountPrefill({ ...identity, phone }).details()).toMatchObject({ phone: international });
  });

  it.each(['061234567', '06123456789', '1612345678', '+33 6 12 AB'])(
    'leaves out the phone %s, for Stripe to ask',
    (phone) => {
      expect(new AccountPrefill({ ...identity, phone }).details()).toMatchObject({ phone: null });
    },
  );
});
