export abstract class ScreenWakeLock {
  abstract keepAwake(): void;
}

export class FakeScreenWakeLock implements ScreenWakeLock {
  private awake = false;

  keepAwake(): void {
    this.awake = true;
  }

  keepsAwake(): boolean {
    return this.awake;
  }
}
