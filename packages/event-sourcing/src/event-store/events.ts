import { EventPage } from './event-page';
import { StoredEvent } from './stored-event';

export abstract class Events {
  abstract loadFrom(globalPosition: number, limit: number): Promise<StoredEvent[]>;
  abstract at(position: number): Promise<StoredEvent>;
  abstract page(eventTypes: string[], after: number, limit: number): Promise<EventPage>;

  // Highest global position the log has reached, 0 when empty. Against a consumer's
  // checkpoint this is how far behind that consumer is — the one staleness measure
  // available whether or not anything has been appended lately.
  abstract head(): Promise<number>;
}
