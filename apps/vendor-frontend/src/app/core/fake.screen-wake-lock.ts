import { ScreenWakeLock } from './screen-wake-lock';

export class FakeScreenWakeLock implements ScreenWakeLock {
  private awake = false;
  private supported = true;

  keepAwake(): void {
    this.awake = true;
  }

  release(): void {
    this.awake = false;
  }

  isSupported(): boolean {
    return this.supported;
  }

  cannotKeepAwake(): void {
    this.supported = false;
  }

  keepsAwake(): boolean {
    return this.awake;
  }
}
