import { Subscriber } from './subscriber';
import { Progress } from './progress';

type Concerns = (subscription: string, subscriber: Subscriber) => boolean;

export class Poke {
  static forType(eventType: string): Poke {
    return new Poke((_, subscriber) => subscriber.eventTypes().includes(eventType));
  }

  static forEveryone(): Poke {
    return new Poke(() => true);
  }

  static forThoseBehind(progress: Progress): Poke {
    return new Poke((subscription) => progress.isBehind(subscription));
  }

  private constructor(private readonly concerns: Concerns) {}

  wakes(subscription: string, subscriber: Subscriber): boolean {
    return this.concerns(subscription, subscriber);
  }
}
