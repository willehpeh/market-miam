import { Component } from '@angular/core';
import { render } from '@testing-library/angular';
import { provideRouter } from '@angular/router';
import { CatalogueFacade } from '../catalogue/catalogue.facade';
import { FakeCatalogueFacade } from '../catalogue/fake.catalogue.facade';

@Component({ template: '' })
class VatRatesScreen {}

describe('VatRatesScreen', () => {
  it('loads the catalogue on arrival', async () => {
    const catalogue = new FakeCatalogueFacade();

    await render(VatRatesScreen, { providers: [provideRouter([]), { provide: CatalogueFacade, useValue: catalogue }] });

    expect(catalogue.loaded).toBe(true);
  });
});
