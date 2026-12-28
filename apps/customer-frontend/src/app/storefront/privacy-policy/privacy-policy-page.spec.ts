import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FakePageStatus } from '../../core/fake.page-status';
import { PageStatus } from '../../core/page-status';
import { Editeur } from '../customer-storefront';
import { FakeStorefrontFacade } from '../fake.storefront.facade';
import { StorefrontFacade } from '../storefront.facade';
import { StorefrontViewModel } from '../storefront-view-model';
import { PrivacyPolicyPage } from './privacy-policy-page';

const MARIE: Editeur = {
  legalName: 'Marie Dupont',
  address: '12 rue des Halles, 92330 Sceaux',
  siret: '73282932000074',
  contactEmail: 'contact@chez-marie.fr',
  phone: '06 12 34 56 78',
  publicationDirector: 'Marie Dupont',
  vatRegime: 'franchise',
  vatNumber: null,
  company: null,
  mediator: null,
};

const MOHAMED: Editeur = { ...MARIE, legalName: 'Mohamed Benali', contactEmail: 'bonjour@chez-mohamed.fr', publicationDirector: 'Mohamed Benali' };

const published = (name: string, editeur: Editeur | null): StorefrontViewModel => ({
  status: 'published',
  editeur,
  vatExempt: true,
  name,
  description: '',
  phone: '06 12 34 56 78',
  coverReference: null,
  socialImageUrl: null,
  items: [],
  upcomingMarkets: [],
});

describe('PrivacyPolicyPage', () => {
  let storefront: FakeStorefrontFacade;
  let status: FakePageStatus;

  beforeEach(() => {
    storefront = new FakeStorefrontFacade();
    status = new FakePageStatus();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: StorefrontFacade, useValue: storefront }, { provide: PageStatus, useValue: status }],
    });
  });

  function render(view: StorefrontViewModel): HTMLElement {
    storefront.with(view);
    const fixture = TestBed.createComponent(PrivacyPolicyPage);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  const addressesToWriteTo = (page: HTMLElement): string[] =>
    Array.from(new Set(Array.from(page.querySelectorAll<HTMLAnchorElement>('a[href^="mailto:"]'), (link) => link.getAttribute('href') ?? '')));

  it.each([
    { stall: 'Chez Marie', vendor: MARIE },
    { stall: 'Chez Mohamed', vendor: MOHAMED },
  ])("tells $stall's customers who is responsible for their data: that vendor for the sale, Market Miam for the service", ({ stall, vendor }) => {
    const page = render(published(stall, vendor));

    expect(page.textContent).toContain(vendor.legalName);
    expect(addressesToWriteTo(page)).toEqual(expect.arrayContaining([`mailto:${vendor.contactEmail}`, 'mailto:contact@marketmiam.fr']));
  });

  it('answers the page as not found while the vendor has given no legal identity, there being no one to name', () => {
    const page = render(published('Chez Marie', null));

    expect(status.saidNotFound()).toBe(true);
    expect(page.querySelector('article')).toBeNull();
  });

  it('answers the page as found once the vendor has given their legal identity', () => {
    render(published('Chez Marie', MARIE));

    expect(status.saidNotFound()).toBe(false);
  });
});
