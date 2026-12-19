import { PauseInForce } from './pause-in-force';

export class NoPause implements PauseInForce {
  holdsAt(): boolean {
    return false;
  }
}
