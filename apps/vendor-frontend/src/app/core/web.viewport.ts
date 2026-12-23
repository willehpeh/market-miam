import { Injectable, Signal, signal } from '@angular/core';
import { Viewport } from './viewport';

@Injectable()
export class WebViewport implements Viewport {
  private readonly aTabletInLandscape = globalThis.matchMedia('(min-width: 64rem) and (orientation: landscape)');
  private readonly wide = signal(this.aTabletInLandscape.matches);

  constructor() {
    this.aTabletInLandscape.addEventListener('change', (change) => this.wide.set(change.matches));
  }

  isWide(): Signal<boolean> {
    return this.wide.asReadonly();
  }
}
