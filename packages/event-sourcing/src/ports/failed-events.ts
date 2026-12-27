import { FailedEvent } from '../domain/failed-event';

export abstract class FailedEvents {
  abstract add(entry: FailedEvent): Promise<void>;
  abstract all(): Promise<FailedEvent[]>;
}
