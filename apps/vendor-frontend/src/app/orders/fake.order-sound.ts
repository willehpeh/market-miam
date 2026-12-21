import { OrderSound } from './order-sound';

export class FakeOrderSound implements OrderSound {
  private played = 0;

  play(): void {
    this.played += 1;
  }

  timesPlayed(): number {
    return this.played;
  }
}
