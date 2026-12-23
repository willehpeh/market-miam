import { Signal, signal } from '@angular/core';

export abstract class Viewport {
  abstract isWide(): Signal<boolean>;
}

export class FakeViewport implements Viewport {
  private readonly wide = signal(false);

  isWide(): Signal<boolean> {
    return this.wide.asReadonly();
  }

  widen(): this {
    this.wide.set(true);
    return this;
  }

  narrow(): this {
    this.wide.set(false);
    return this;
  }
}
