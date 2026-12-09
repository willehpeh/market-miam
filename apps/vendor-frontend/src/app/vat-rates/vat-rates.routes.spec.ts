import { TestBed } from '@angular/core/testing';
import { provideRouter, Route, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { LegalIdentityFacade } from '../legal-identity/legal-identity.facade';
import { FakeLegalIdentityFacade } from '../legal-identity/fake.legal-identity.facade';
import { LegalIdentityView } from '../legal-identity/legal-identity';
import { CatalogueFacade } from '../catalogue/catalogue.facade';
import { FakeCatalogueFacade } from '../catalogue/fake.catalogue.facade';

const vatRatesRoutes: Route[] = [{ path: '', loadComponent: () => import('./vat-rates-screen').then(m => m.VatRatesScreen) }];

const identity = (vatRegime: string): LegalIdentityView => ({
  siret: '73282932000074',
  legalName: 'Acme SARL',
  address: '1 rue du Pain, 69004 Lyon',
  contactEmail: 'contact@acme.fr',
  phone: '04 78 00 00 00',
  vatRegime,
  mediatorName: null,
  mediatorUrl: null,
  legalForm: null,
  shareCapital: null,
  registryCity: null,
  legalRepresentative: null,
});

async function arriveAs(vatRegime: string): Promise<string> {
  const legalIdentity = new FakeLegalIdentityFacade();
  legalIdentity.identity.set(identity(vatRegime));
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
    expect(await arriveAs('franchise')).toBe('/dashboard');
  });

  it('lets a vendor who charges VAT in', async () => {
    expect(await arriveAs('assujetti')).toBe('/dashboard/vat-rates');
  });
});
