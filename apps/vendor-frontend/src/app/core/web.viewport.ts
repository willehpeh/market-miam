import { Injectable, Signal, signal } from '@angular/core';
import { Viewport } from './viewport';

@Injectable()
export class WebViewport implements Viewport {
  private readonly atLeastATabletInLandscape = globalThis.matchMedia('(min-width: 64rem)');
  private readonly wide = signal(this.atLeastATabletInLandscape.matches);

  constructor() {
    this.atLeastATabletInLandscape.addEventListener('change', (change) => this.wide.set(change.matches));
  }

  isWide(): Signal<boolean> {
    return this.wide.asReadonly();
  }
}
