import { EventHandler } from '../ports/event-handler';

type Concerns = (subscription: string, handler: EventHandler) => boolean;

export class Poke {
  static forEveryone(): Poke {
    return new Poke(() => true);
  }

  private constructor(private readonly concerns: Concerns) {}

  wakes(subscription: string, handler: EventHandler): boolean {
    return this.concerns(subscription, handler);
  }
}
