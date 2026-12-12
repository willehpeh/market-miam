import { DOCUMENT, inject, Injectable } from '@angular/core';
import type { ExternalNavigation } from './external-navigation';

@Injectable({ providedIn: 'root' })
export class WebExternalNavigation implements ExternalNavigation {
  private readonly document = inject(DOCUMENT);

  goTo(url: string): void {
    this.document.location.assign(url);
  }
}
