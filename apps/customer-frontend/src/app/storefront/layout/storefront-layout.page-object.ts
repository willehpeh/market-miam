import { provideRouter } from '@angular/router';
import { render, RenderResult, screen } from '@testing-library/angular';
import { PageObject } from '../../core/page-object';
import { FakeStorefrontFacade } from '../fake.storefront.facade';
import { StorefrontFacade } from '../storefront.facade';
import { StorefrontLayout } from './storefront-layout';

export class StorefrontLayoutPageObject extends PageObject<StorefrontLayout> {
  private constructor(view: RenderResult<StorefrontLayout>) {
    super(view);
  }

  static async render({ storefront = new FakeStorefrontFacade() }: { storefront?: StorefrontFacade } = {}): Promise<StorefrontLayoutPageObject> {
    const view = await render(StorefrontLayout, {
      providers: [provideRouter([]), { provide: StorefrontFacade, useValue: storefront }],
    });
    return new StorefrontLayoutPageObject(view);
  }

  vendorName(): HTMLElement {
    return screen.getByRole('heading', { level: 1 });
  }

  comingSoonNotice(): HTMLElement {
    return screen.getByText('Bientôt en ligne');
  }

  notFoundNotice(): HTMLElement {
    return screen.getByText('Boutique introuvable');
  }
}
