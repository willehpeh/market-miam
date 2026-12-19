import { PauseInForce } from './pause-in-force';

export class OpenEndedPause implements PauseInForce {
  holdsAt(): boolean {
    return true;
  }
}
