import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { LegalIdentityFacade } from '../legal-identity/legal-identity.facade';
import { FakeLegalIdentityFacade } from '../legal-identity/fake.legal-identity.facade';
import { LegalIdentityView } from '../legal-identity/legal-identity';
import { CatalogueFacade } from '../catalogue/catalogue.facade';
import { FakeCatalogueFacade } from '../catalogue/fake.catalogue.facade';
import { vatRatesRoutes } from './vat-rates.routes';


const identity = (vatRegime: string): LegalIdentityView => ({
  siret: '73282932000074',
  legalName: 'Acme SARL',
  street: '1 rue du Pain',
  codePostal: '69004',
  town: 'Lyon',
  contactEmail: 'contact@acme.fr',
  phone: '04 78 00 00 00',
  vatRegime,
  vatNumber: null,
  mediatorName: null,
  mediatorUrl: null,
  legalForm: null,
  shareCapital: null,
  registryCity: null,
  legalRepresentative: null,
});

async function arriveWith(declared: LegalIdentityView | null): Promise<string> {
  const legalIdentity = new FakeLegalIdentityFacade();
  legalIdentity.identity.set(declared);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: 'dashboard', children: [] }, { path: 'dashboard/vat-rates', children: vatRatesRoutes }]),
      { provide: LegalIdentityFacade, useValue: legalIdentity },
      { provide: CatalogueFacade, useValue: new FakeCatalogueFacade() },
    ],
  });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl('/dashboard/vat-rates');
  return TestBed.inject(Router).url;
}

describe('VAT rates routes', () => {
  it('sends a vendor under the franchise en base back to the dashboard', async () => {
    expect(await arriveWith(identity('franchise'))).toBe('/dashboard');
  });

  it('sends a vendor yet to give their legal identity back to the dashboard', async () => {
    expect(await arriveWith(null)).toBe('/dashboard');
  });

  it('lets a vendor who charges VAT in', async () => {
    expect(await arriveWith(identity('assujetti'))).toBe('/dashboard/vat-rates');
  });
});
