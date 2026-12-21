import { Injectable } from '@angular/core';
import { ScreenWakeLock } from './screen-wake-lock';

@Injectable()
export class WebScreenWakeLock implements ScreenWakeLock {
  private held?: Promise<WakeLockSentinel>;

  keepAwake(): void {
    if (this.isSupported()) {
      this.held = navigator.wakeLock.request('screen');
    }
  }

  release(): void {
    void this.held?.then((lock) => lock.release());
    this.held = undefined;
  }

  isSupported(): boolean {
    return 'wakeLock' in navigator;
  }
}
