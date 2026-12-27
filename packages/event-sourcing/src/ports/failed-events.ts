import { FailedEvent } from '../domain/failed-event';

export abstract class FailedEvents {
  abstract add(entry: FailedEvent): Promise<void>;
  abstract all(): Promise<FailedEvent[]>;
  abstract remove(processor: string, position: number): Promise<void>;
}
