import { Instant } from './instant';

export abstract class Clock {
  abstract now(): Instant;
}
