import { Injectable } from '@angular/core';
import { WebExternalNavigation } from './web.external-navigation';

@Injectable({ providedIn: 'root', useClass: WebExternalNavigation })
export abstract class ExternalNavigation {
  abstract goTo(url: string): void;
}
