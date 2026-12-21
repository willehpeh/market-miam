import { Injectable } from '@angular/core';
import { ScreenWakeLock } from './screen-wake-lock';

@Injectable()
export class WebScreenWakeLock implements ScreenWakeLock {
  keepAwake(): void {
    void navigator.wakeLock.request('screen');
  }
}
