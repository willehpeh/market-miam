export abstract class ScreenWakeLock {
  abstract keepAwake(): void;
  abstract release(): void;
  abstract isSupported(): boolean;
}
