import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FakeStorefrontFacade } from '../fake.storefront.facade';
import { StorefrontFacade } from '../storefront.facade';
import { StorefrontViewModel } from '../storefront-view-model';
import { CgvPage } from './cgv-page';
import { CHEZ_MARIE_CGV } from './chez-marie-cgv';

const CHEZ_MARIE: StorefrontViewModel = {
  status: 'published',
  editeur: {
    legalName: 'Marie Dupont',
    address: '12 rue des Lilas, 75011 Paris',
    siret: '73282932000074',
    contactEmail: 'contact@chezmarie.fr',
    phone: '01 23 45 67 89',
    publicationDirector: 'Marie Dupont',
    vatRegime: 'franchise',
    vatNumber: null,
    company: null,
    mediator: { name: 'CM2C', url: 'https://www.cm2c.net' },
  },
  vatExempt: true,
  name: 'Chez Marie',
  description: '',
  phone: '',
  coverReference: null,
  socialImageUrl: null,
  items: [],
  upcomingMarkets: [],
};

describe('CgvPage', () => {
  let storefront: FakeStorefrontFacade;

  beforeEach(() => {
    storefront = new FakeStorefrontFacade();
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: StorefrontFacade, useValue: storefront }] });
  });

  function render(view: StorefrontViewModel): HTMLElement {
    storefront.holding(view);
    const fixture = TestBed.createComponent(CgvPage);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  const paragraphs = (page: HTMLElement): string[] =>
    Array.from(page.querySelectorAll('article :is(h1, h2, p)'), (block) => (block.textContent ?? '').trim());

  it('shows the CGV paragraph by paragraph, exactly as Commander hashes them', () => {
    const page = render(CHEZ_MARIE);

    expect(paragraphs(page)).toEqual(CHEZ_MARIE_CGV.split('\n\n'));
  });
});
