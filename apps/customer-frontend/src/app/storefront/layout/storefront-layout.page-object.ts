import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { render, RenderResult, screen } from '@testing-library/angular';
import { FakePageStatus } from '../../core/fake.page-status';
import { PageObject } from '../../core/page-object';
import { PageStatus } from '../../core/page-status';
import { BasketFacade } from '../basket/basket.facade';
import { FakeBasketFacade } from '../basket/fake.basket.facade';
import { FakeStorefrontFacade } from '../fake.storefront.facade';
import { StorefrontFacade } from '../storefront.facade';
import { StorefrontLayout } from './storefront-layout';

export class StorefrontLayoutPageObject extends PageObject<StorefrontLayout> {
  private constructor(view: RenderResult<StorefrontLayout>) {
    super(view);
  }

  static async render({
    storefront = new FakeStorefrontFacade(),
    basket = new FakeBasketFacade(),
    status = new FakePageStatus(),
  }: { storefront?: StorefrontFacade; basket?: BasketFacade; status?: PageStatus } = {}): Promise<StorefrontLayoutPageObject> {
    const view = await render(StorefrontLayout, {
      providers: [provideRouter([{ path: 'carte', children: [] }]), { provide: StorefrontFacade, useValue: storefront }, { provide: BasketFacade, useValue: basket }, { provide: PageStatus, useValue: status }],
    });
    await TestBed.inject(Router).navigateByUrl('/carte');
    view.detectChanges();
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

  queryNotFoundNotice(): HTMLElement | null {
    return screen.queryByText('Boutique introuvable');
  }

  queryLoading(): HTMLElement | null {
    return screen.queryByRole('status');
  }

  basketLink(): HTMLElement {
    return screen.getByRole('link', { name: /^Panier/ });
  }

  queryBasketLink(): HTMLElement | null {
    return screen.queryByRole('link', { name: /^Panier/ });
  }
}
