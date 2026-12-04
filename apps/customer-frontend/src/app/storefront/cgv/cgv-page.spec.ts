import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FakeStorefrontFacade } from '../fake.storefront.facade';
import { StorefrontFacade } from '../storefront.facade';
import { StorefrontViewModel } from '../storefront-view-model';
import { CgvPage } from './cgv-page';

const CHEZ_MARIE: StorefrontViewModel = {
  status: 'published',
  editeur: null,
  vatExempt: false,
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

  it('is headed Conditions générales de vente', () => {
    const page = render(CHEZ_MARIE);

    expect(page.querySelector('h1')).toHaveTextContent('Conditions générales de vente');
  });
});
