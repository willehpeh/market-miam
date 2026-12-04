import { DOCUMENT, inject, Injectable } from '@angular/core';
import { BrowserLocation } from './browser-location';

@Injectable()
export class DocumentLocation implements BrowserLocation {
  private readonly document = inject(DOCUMENT);

  assign(url: string): void {
    this.document.location.assign(url);
  }
}
