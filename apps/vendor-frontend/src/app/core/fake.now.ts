import { Signal, signal } from '@angular/core';
import { Now } from './now';

export class FakeNow implements Now {
  private readonly at = signal('00:00');

  time(): Signal<string> {
    return this.at.asReadonly();
  }

  isAt(time: string): void {
    this.at.set(time);
  }
}
