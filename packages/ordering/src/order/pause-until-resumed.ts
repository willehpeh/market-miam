import { PauseLength } from './pause-length';

export class PauseUntilResumed implements PauseLength {
  endFrom(): undefined {
    return undefined;
  }
}
