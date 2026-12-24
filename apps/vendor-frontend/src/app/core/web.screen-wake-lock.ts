import { Injectable } from '@angular/core';
import { ScreenWakeLock } from './screen-wake-lock';

@Injectable()
export class WebScreenWakeLock implements ScreenWakeLock {
  private requested?: Promise<WakeLockSentinel>;

  keepAwake(): void {
    if (this.isSupported()) {
      this.requested = navigator.wakeLock.request('screen');
    }
  }

  release(): void {
    void this.requested?.then((lock) => lock.release());
    this.requested = undefined;
  }

  isSupported(): boolean {
    return 'wakeLock' in navigator;
  }
}
