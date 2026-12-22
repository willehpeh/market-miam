import { CodeSound } from './code-sound';

export class FakeCodeSound implements CodeSound {
  private confirmed = 0;
  private refused = 0;

  confirm(): void {
    this.confirmed += 1;
  }

  refuse(): void {
    this.refused += 1;
  }

  timesConfirmed(): number {
    return this.confirmed;
  }

  timesRefused(): number {
    return this.refused;
  }
}
