import { ScreenWakeLock } from './screen-wake-lock';

export class FakeScreenWakeLock implements ScreenWakeLock {
  private awake = false;

  keepAwake(): void {
    this.awake = true;
  }

  keepsAwake(): boolean {
    return this.awake;
  }
}
