import { EventHandler } from '../ports/event-handler';
import { Progress } from './progress';

type Concerns = (subscription: string, handler: EventHandler) => boolean;

export class Poke {
  static forType(eventType: string): Poke {
    return new Poke((_, handler) => handler.eventTypes().includes(eventType));
  }

  static forEveryone(): Poke {
    return new Poke(() => true);
  }

  static forThoseBehind(progress: Progress): Poke {
    return new Poke((subscription) => progress.isBehind(subscription));
  }

  private constructor(private readonly concerns: Concerns) {}

  wakes(subscription: string, handler: EventHandler): boolean {
    return this.concerns(subscription, handler);
  }
}
